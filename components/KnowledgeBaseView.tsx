
import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { QualityRecord, AfterSalesRecord, DFMEARecord, InspectionRecord, StandardDocument } from '../types';
import { getSemanticKeywords, generateSummary, AISummaryResult } from '../services/geminiService'; 
import { dbService, safeUUID } from '../services/db'; 
import { 
    Search, BookOpen, AlertTriangle, TrendingUp, Truck, 
    Factory, BrainCircuit, Sparkles, Loader2, RotateCcw, 
    BarChart3, AlertOctagon, CheckCircle2, ArrowRight,
    Package, User as UserIcon, Lightbulb, Zap, ShieldAlert,
    FileText, Upload, Download, Eye, Trash2, Calendar, File
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { safeDate } from '../utils/dateUtils';
import { formatCurrency, formatFileSize } from '../utils/format';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useOutletContext } from 'react-router-dom';
import { useApp } from '../contexts/AppContext';
import { Modal } from './common/Modal';
import { useToast } from './Toast';
import { useConfirm } from '../contexts/ConfirmContext';

// --- Constants for Chinese Mapping ---
const TYPE_MAP: Record<string, string> = {
    'Engineering': '工程质量',
    'AfterSales': '售后反馈',
    'Inspection': '检验记录',
    'DFMEA': '设计风险'
};

const RISK_MAP: Record<string, string> = {
    'High': '高风险',
    'Medium': '中风险',
    'Low': '低风险'
};

const STATUS_MAP: Record<string, string> = {
    'Open': '待处理',
    'Closed': '已关闭',
    'Pass': '合格',
    'Fail': '不合格',
    'Conditional': '让步',
    'New': '新建',
    'In Progress': '处理中',
    'Parts Pending': '待发件',
    'Verification': '待验证',
    'Claiming': '索赔中',
    'Active': '生效',
    'Draft': '草稿',
    'Archived': '归档'
};

interface KnowledgeBaseViewProps {
  engineeringRecords?: QualityRecord[];
  afterSalesRecords?: AfterSalesRecord[];
  dfmeaRecords?: DFMEARecord[];
}

export const KnowledgeBaseView: React.FC<KnowledgeBaseViewProps> = () => {
  const { t } = useLanguage();
  const { currentYear } = useOutletContext<{ currentYear: number }>();
  const { orders, currentUser } = useApp();
  const toast = useToast();
  const { confirm } = useConfirm();
  const queryClient = useQueryClient();
  
  // --- Tabs ---
  const [activeTab, setActiveTab] = useState<'search' | 'standards'>('search');

  // --- Global Data Fetching (for Dashboard stats) ---
  const { data: allEng = [] } = useQuery({ queryKey: ['kb_eng'], queryFn: () => dbService.getAllRecords() });
  const { data: allInsp = [] } = useQuery({ queryKey: ['kb_insp'], queryFn: () => dbService.getAllInspectionRecords() });
  const { data: allAs = [] } = useQuery({ queryKey: ['kb_as'], queryFn: () => dbService.getAllAfterSalesRecords() });
  
  // --- Standards Data ---
  const { data: standards = [], isLoading: isLoadingStandards } = useQuery({ 
      queryKey: ['standards'], 
      queryFn: () => dbService.getAllStandardDocuments() 
  });

  // --- Search State ---
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchStatus, setSearchStatus] = useState(''); // Text status
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [hasPerformedSearch, setHasPerformedSearch] = useState(false);
  const [usedKeywords, setUsedKeywords] = useState<string[]>([]);
  
  // --- AI Insight State (Search) ---
  const [aiInsight, setAiInsight] = useState<AISummaryResult | null>(null);
  const [isAiThinking, setIsAiThinking] = useState(false);

  // --- Plan 2: Recurring Issue Insight State ---
  const [recurringInsight, setRecurringInsight] = useState<AISummaryResult | null>(null);
  const [isAnalyzingRecurring, setIsAnalyzingRecurring] = useState(false);

  // --- Plan 3: Supplier Insight State ---
  const [supplierInsight, setSupplierInsight] = useState<AISummaryResult | null>(null);
  const [isAnalyzingSuppliers, setIsAnalyzingSuppliers] = useState(false);

  // --- Standards State ---
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewFile, setPreviewFile] = useState<StandardDocument | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadCategory, setUploadCategory] = useState<string>('');
  const [selectedStandardCategory, setSelectedStandardCategory] = useState<string | null>(null); // null = All

  // Extract unique categories from existing standards + defaults
  const availableCategories = useMemo(() => {
      const defaults = ['通用', '进货检验', '过程检验', '成品检验', '体系文件', '安全规范'];
      const existing = standards.map((s: StandardDocument) => s.category).filter(Boolean);
      return Array.from(new Set([...defaults, ...existing])).sort();
  }, [standards]);

  // Filter standards based on selection
  const filteredStandards = useMemo(() => {
      if (!selectedStandardCategory) return standards;
      return standards.filter((doc: StandardDocument) => doc.category === selectedStandardCategory);
  }, [standards, selectedStandardCategory]);

  // Auto-set upload category when switching filters
  useEffect(() => {
      if (selectedStandardCategory) {
          setUploadCategory(selectedStandardCategory);
      }
  }, [selectedStandardCategory]);

  // --- 1. Dashboard Logic (Aggregations) ---
  const dashboardStats = useMemo(() => {
      // A. Recurring Issues
      const issueCounts: Record<string, { count: number, loss: number, type: string }> = {};
      allEng.forEach(r => {
          const key = r.partName || 'Unknown';
          if (!issueCounts[key]) issueCounts[key] = { count: 0, loss: 0, type: 'Engineering' };
          issueCounts[key].count++;
          issueCounts[key].loss += Number(r.lossAmount || 0);
      });
      const topRecurring = Object.entries(issueCounts)
          .sort((a, b) => b[1].count - a[1].count)
          .slice(0, 6);

      // B. Supplier 360 Analysis
      const supplierMap: Record<string, { incomingFail: number, engIssues: number, asClaims: number, total: number }> = {};
      
      const initSup = (name: string) => {
          if (!name || name === 'Unknown' || name === '-') return;
          if (!supplierMap[name]) supplierMap[name] = { incomingFail: 0, engIssues: 0, asClaims: 0, total: 0 };
      };

      // Scan Incoming
      allInsp.filter(r => r.category === 'Incoming').forEach(r => {
          const name = r.supplierName;
          if (name) {
              initSup(name);
              if (r.result === 'Fail') {
                  supplierMap[name].incomingFail++;
                  supplierMap[name].total++;
              }
          }
      });

      // Scan Engineering
      const knownSuppliers = Object.keys(supplierMap);
      allEng.forEach(r => {
          const dept = r.responsibleDepartment;
          if (dept && knownSuppliers.includes(dept)) {
              supplierMap[dept].engIssues++;
              supplierMap[dept].total++;
          }
      });

      // Scan AfterSales
      allAs.forEach(r => {
          const brand = r.supplierBrand;
          if (brand) {
              initSup(brand);
              supplierMap[brand].asClaims++;
              supplierMap[brand].total++;
          }
      });

      const worstSuppliers = Object.entries(supplierMap)
          .sort((a, b) => b[1].total - a[1].total)
          .filter(s => s[1].total > 0)
          .slice(0, 6);

      // C. Project/Order Analysis
      const projectRisks: Record<string, { issues: number, asClaims: number }> = {};
      allEng.forEach(r => {
          const k = r.orderNumber;
          if (!projectRisks[k]) projectRisks[k] = { issues: 0, asClaims: 0 };
          projectRisks[k].issues++;
      });
      allAs.forEach(r => {
          const k = r.orderNumber;
          if (!projectRisks[k]) projectRisks[k] = { issues: 0, asClaims: 0 };
          projectRisks[k].asClaims++;
      });
      const riskyProjects = Object.entries(projectRisks)
          .map(([id, stat]) => ({ id, score: stat.issues + stat.asClaims * 2 }))
          .sort((a, b) => b.score - a.score)
          .slice(0, 6);

      return { topRecurring, worstSuppliers, riskyProjects };
  }, [allEng, allInsp, allAs]);

  // --- Plan 2: AI Handler (Recurring) ---
  const handleAnalyzeRecurring = async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (dashboardStats.topRecurring.length === 0) return;
      
      setIsAnalyzingRecurring(true);
      setRecurringInsight(null);

      try {
          const top3 = dashboardStats.topRecurring.slice(0, 3);
          let contextData = "请根据以下Top 3重复性质量问题进行分析：\n\n";
          top3.forEach(([partName, stat], index) => {
              contextData += `问题 #${index + 1}: ${partName} (累计发生: ${stat.count}次)\n`;
              const records = allEng
                  .filter(r => (r.partName || 'Unknown') === partName)
                  .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                  .slice(0, 3);
              records.forEach(r => contextData += `- 现象: ${r.description}, 原因: ${r.analysis || '未分析'}\n`);
              contextData += "\n";
          });
          contextData += "任务：作为质量总监，请分析这些高频故障的共性根因，并给出一项最具价值的改进建议。";
          const result = await generateSummary(contextData);
          setRecurringInsight(result);
      } catch (e) { console.error(e); } finally { setIsAnalyzingRecurring(false); }
  };

  // --- Plan 3: AI Handler (Suppliers) ---
  const handleAnalyzeSuppliers = async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (dashboardStats.worstSuppliers.length === 0) return;

      setIsAnalyzingSuppliers(true);
      setSupplierInsight(null);

      try {
          const top3 = dashboardStats.worstSuppliers.slice(0, 3);
          let contextData = "请对以下异常供应商进行综合评估（结合进货、制程、售后数据）：\n\n";
          
          top3.forEach(([name, stat], index) => {
              contextData += `供应商 #${index + 1}: ${name}\n`;
              contextData += `  - 数据概览: 进货检验不合格 ${stat.incomingFail} 次, 厂内制程异常 ${stat.engIssues} 次, 售后索赔 ${stat.asClaims} 次。\n`;
              
              const engSamples = allEng.filter(r => r.responsibleDepartment === name).slice(0, 1).map(r => r.description).join('; ');
              const asSamples = allAs.filter(r => r.supplierBrand === name).slice(0, 1).map(r => r.issueDescription).join('; ');
              
              if(engSamples) contextData += `  - 厂内问题样本: ${engSamples}\n`;
              if(asSamples) contextData += `  - 售后问题样本: ${asSamples}\n`;
              contextData += "\n";
          });

          contextData += "任务：作为供应链质量经理(SQE)，请分析这些供应商的主要短板（是来料差、还是加工难、还是耐用性差？），并建议是 '辅导改进' 还是 '寻找替代'。";

          const result = await generateSummary(contextData);
          setSupplierInsight(result);
      } catch (e) { console.error(e); } finally { setIsAnalyzingSuppliers(false); }
  };

  // --- 2. Search Logic (Enhanced with Semantic Expansion) ---
  const handleSearch = async (overrideQuery?: string) => {
      const q = overrideQuery || searchQuery;
      if (!q.trim()) return;
      
      setSearchQuery(q); 
      setIsSearching(true);
      setSearchStatus("AI 正在分析语义...");
      setSearchResults([]); 
      setHasPerformedSearch(true);
      setAiInsight(null);
      setUsedKeywords([]);
      
      try {
          // 1. Get Semantic Keywords
          let keywords: string[] = [];
          try {
              keywords = await getSemanticKeywords(q);
              keywords = keywords.filter(k => k.toLowerCase() !== q.toLowerCase());
              setUsedKeywords(keywords);
          } catch (e) {
              console.warn("Keyword expansion failed", e);
          }

          setSearchStatus("正在全库检索...");

          // 2. DB Search with Keywords
          const exactResults = await dbService.globalSearch(q, keywords);
          
          // 3. Map Data
          const mappedResults = exactResults.map((r: any) => {
              const relatedOrder = orders.find(o => o.orderNumber === r.orderNumber);
              
              let projectName = '未知';
              let team = '-';
              let loss = 0;

              if (r._sourceType === 'Engineering') {
                  projectName = relatedOrder?.productName || relatedOrder?.customerName || '-';
                  team = r.responsibleDepartment || '-';
                  loss = Number(r.lossAmount || 0);
              } else if (r._sourceType === 'AfterSales') {
                  projectName = r.projectName || relatedOrder?.productName || '-';
                  team = r.respDept || '-';
                  loss = Number(r.qualityLoss || 0) + Number(r.actualClaim || 0);
              } else if (r._sourceType === 'Inspection') {
                  projectName = relatedOrder?.productName || r.projectName || '-';
                  team = r.category === 'Incoming' ? r.supplierName : r.team;
                  loss = 0;
              } else if (r._sourceType === 'DFMEA') {
                  projectName = r.project || relatedOrder?.productName || '-';
                  team = r.responsibility || '设计部';
                  loss = 0;
              }

              return {
                  id: r.id,
                  title: r.partName || r.issueDescription || r.item || r.itemName || '记录',
                  desc: r.description || r.issueDescription || r.cause || r.remarks || '',
                  date: safeDate(r.date || r.occurDate || r.createdAt),
                  type: r._sourceType,
                  status: r.status || r.claimStatus || r.result,
                  solution: r.solution || r.recommendedAction || r.actualSolution,
                  orderNo: r.orderNumber || '-',
                  projectName: projectName,
                  team: team,
                  loss: loss,
                  raw: r
              };
          });

          setSearchResults(mappedResults);

          // 4. Trigger AI Deep Insight
          if (mappedResults.length > 0) {
              setIsAiThinking(true);
              const context = `
搜索关键词: "${q}"
找到记录数: ${mappedResults.length}
相关记录样本 (Top 10):
${mappedResults.slice(0, 10).map((r, i) => `${i+1}. [${TYPE_MAP[r.type]}] 项目:${r.title}, 描述:${r.desc}, 原因/方案:${r.solution}, 责任方:${r.team}`).join('\n')}

任务: 作为质量总监，请对上述搜索结果进行综合分析。
1. 总结这些记录反映出的共性质量问题或供应商短板。
2. 提出一条具体的改进建议。
请使用中文回答。
`;
              const insight = await generateSummary(context);
              setAiInsight(insight);
              setIsAiThinking(false);
          }

      } catch (e) {
          console.error(e);
      } finally {
          setIsSearching(false);
          setSearchStatus('');
      }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') handleSearch();
  };

  // --- Standards Handlers ---
  const handleUploadClick = () => {
      fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      setIsUploading(true);
      try {
          // 1. Upload File
          const serverUrl = await dbService.uploadFile(file);
          
          // 2. Create Record
          const newDoc: StandardDocument = {
              id: safeUUID(),
              name: file.name,
              category: uploadCategory || '通用', 
              path: serverUrl,
              size: file.size,
              uploadedBy: currentUser?.username || 'Unknown',
              createdAt: Date.now()
          };
          
          await dbService.saveStandardDocument(newDoc);
          toast.success(t('msg.saved'));
          queryClient.invalidateQueries({ queryKey: ['standards'] });
      } catch (err) {
          toast.error(t('msg.failed'));
          console.error(err);
      } finally {
          setIsUploading(false);
          if (fileInputRef.current) fileInputRef.current.value = '';
      }
  };

  const handleDeleteStandard = async (id: string) => {
      if (await confirm({ message: t('msg.confirmDeleteMsg'), type: 'danger' })) {
          try {
              await dbService.deleteStandardDocument(id);
              toast.success(t('msg.deleted'));
              queryClient.invalidateQueries({ queryKey: ['standards'] });
          } catch (e) {
              toast.error(t('msg.failed'));
          }
      }
  };

  // --- Render Helpers ---
  const getTypeColor = (type: string) => {
      switch(type) {
          case 'Engineering': return 'bg-blue-100 text-blue-700';
          case 'AfterSales': return 'bg-green-100 text-green-700';
          case 'DFMEA': return 'bg-purple-100 text-purple-700';
          case 'Inspection': return 'bg-orange-100 text-orange-700';
          default: return 'bg-slate-100 text-slate-600';
      }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50/50">
        
        {/* Navigation Tabs (Header) */}
        <div className="bg-white border-b border-gray-200 px-8 pt-6 shadow-sm sticky top-0 z-20">
            <div className="max-w-6xl mx-auto">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                        <BookOpen className="w-6 h-6 text-indigo-600" /> {t('kb.title')}
                    </h2>
                </div>
                
                <div className="flex gap-6">
                    <button 
                        onClick={() => setActiveTab('search')}
                        className={`pb-3 px-2 text-sm font-bold border-b-2 transition-colors ${
                            activeTab === 'search' 
                                ? 'border-indigo-600 text-indigo-600' 
                                : 'border-transparent text-slate-500 hover:text-slate-700'
                        }`}
                    >
                        {t('kb.semantic')}
                    </button>
                    <button 
                        onClick={() => setActiveTab('standards')}
                        className={`pb-3 px-2 text-sm font-bold border-b-2 transition-colors ${
                            activeTab === 'standards' 
                                ? 'border-indigo-600 text-indigo-600' 
                                : 'border-transparent text-slate-500 hover:text-slate-700'
                        }`}
                    >
                        {t('kb.standards')}
                    </button>
                </div>
            </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6">
            
            {/* --- SEARCH TAB --- */}
            {activeTab === 'search' && (
                <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in">
                    {/* Search Box */}
                    <div className="relative shadow-xl shadow-indigo-500/10 rounded-2xl bg-white">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                            <Search className="h-5 w-5 text-indigo-400" />
                        </div>
                        <input 
                            type="text" 
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={handleKeyDown}
                            className="block w-full pl-12 pr-32 py-4 bg-transparent border-2 border-indigo-50 rounded-2xl leading-5 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 sm:text-sm font-medium transition-all" 
                            placeholder={t('kb.placeholderSemantic')}
                        />
                        <div className="absolute inset-y-1 right-1 flex">
                            <button 
                                onClick={() => handleSearch()}
                                disabled={isSearching || !searchQuery.trim()}
                                className="inline-flex items-center px-6 py-2 border border-transparent text-sm font-bold rounded-xl text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition-all shadow-md"
                            >
                                {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : t('action.search')}
                            </button>
                        </div>
                    </div>

                    {/* Loading & Status */}
                    {isSearching && (
                        <div className="flex flex-col items-center justify-center py-12">
                            <Loader2 className="w-10 h-10 text-indigo-500 animate-spin mb-4" />
                            <p className="text-sm font-bold text-slate-500">{searchStatus || t('common.loading')}</p>
                        </div>
                    )}

                    {/* Results / Dashboard */}
                    {!isSearching && (
                        <>
                            {/* Empty State: Analytics Dashboard */}
                            {searchResults.length === 0 && !hasPerformedSearch && (
                                <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                                    {/* Dashboard content reused from original */}
                                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 relative overflow-hidden">
                                        <div className="flex justify-between items-start mb-6">
                                            <div className="flex items-center gap-2">
                                                <div className="p-2 bg-rose-50 rounded-lg text-rose-600"><AlertOctagon className="w-5 h-5"/></div>
                                                <h3 className="text-lg font-bold text-slate-800">高频重复性问题</h3>
                                            </div>
                                            <button 
                                                onClick={handleAnalyzeRecurring}
                                                disabled={isAnalyzingRecurring || dashboardStats.topRecurring.length === 0}
                                                className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg text-xs font-bold shadow-md hover:shadow-lg transition-all active:scale-95 disabled:opacity-50"
                                            >
                                                {isAnalyzingRecurring ? <Loader2 className="w-3.5 h-3.5 animate-spin"/> : <Sparkles className="w-3.5 h-3.5"/>}
                                                AI 智能诊断
                                            </button>
                                        </div>
                                        
                                        {/* AI Insight Section */}
                                        {recurringInsight && (
                                            <div className="mb-6 p-4 bg-indigo-50/50 rounded-xl border border-indigo-100 animate-in zoom-in-95 duration-300">
                                                <div className="flex items-start gap-3">
                                                    <div className="p-2 bg-white rounded-full shadow-sm text-indigo-600"><BrainCircuit className="w-5 h-5"/></div>
                                                    <div className="flex-1">
                                                        <h4 className="text-sm font-black text-indigo-900 mb-1 flex items-center gap-2">
                                                            AI 深度洞察报告 
                                                            {recurringInsight.riskLevel && <span className={`text-[9px] px-2 py-0.5 rounded border ${recurringInsight.riskLevel === 'High' ? 'bg-red-100 text-red-700 border-red-200' : 'bg-green-100 text-green-700 border-green-200'}`}>{RISK_MAP[recurringInsight.riskLevel] || recurringInsight.riskLevel}</span>}
                                                        </h4>
                                                        <p className="text-xs text-slate-700 leading-relaxed mb-3">{recurringInsight.summary}</p>
                                                        <div className="flex items-start gap-2 p-2 bg-white rounded-lg border border-indigo-100">
                                                            <Lightbulb className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0"/>
                                                            <span className="text-xs font-bold text-slate-600">{recurringInsight.suggestion}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                            {dashboardStats.topRecurring.map(([name, stat], i) => (
                                                <div key={i} className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100 hover:border-rose-200 hover:shadow-md transition-all cursor-pointer group" onClick={() => handleSearch(name)}>
                                                    <div>
                                                        <div className="font-bold text-slate-700 text-sm mb-1 line-clamp-1 group-hover:text-rose-600" title={name}>{name}</div>
                                                        <div className="text-xs text-rose-500 font-medium">损失: ¥{formatCurrency(stat.loss)}</div>
                                                    </div>
                                                    <div className="h-8 w-8 rounded-full bg-white border border-slate-200 flex items-center justify-center font-black text-slate-600 text-xs shadow-sm group-hover:scale-110 transition-transform">
                                                        {stat.count}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    
                                    {/* Supplier & Project Stats */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                                            <div className="flex justify-between items-start mb-6">
                                                <div className="flex items-center gap-2">
                                                    <div className="p-2 bg-orange-50 rounded-lg text-orange-600"><Truck className="w-5 h-5"/></div>
                                                    <div>
                                                        <h3 className="text-lg font-bold text-slate-800">异常供应商管理</h3>
                                                        <p className="text-[10px] text-slate-400 font-medium">综合: 进货 + 厂内 + 售后</p>
                                                    </div>
                                                </div>
                                                <button 
                                                    onClick={handleAnalyzeSuppliers}
                                                    disabled={isAnalyzingSuppliers || dashboardStats.worstSuppliers.length === 0}
                                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-100 text-orange-700 rounded-lg text-xs font-bold hover:bg-orange-200 transition-all active:scale-95 disabled:opacity-50"
                                                >
                                                    {isAnalyzingSuppliers ? <Loader2 className="w-3.5 h-3.5 animate-spin"/> : <ShieldAlert className="w-3.5 h-3.5"/>}
                                                    供应商评估
                                                </button>
                                            </div>
                                            {supplierInsight && (
                                                <div className="mb-4 p-3 bg-orange-50/50 rounded-xl border border-orange-100 animate-in zoom-in-95 duration-300">
                                                    <h4 className="text-xs font-black text-orange-800 mb-1 flex items-center gap-1">
                                                        <BrainCircuit className="w-3.5 h-3.5"/> SQE 智能建议
                                                    </h4>
                                                    <p className="text-[10px] text-slate-700 leading-relaxed mb-2">{supplierInsight.summary}</p>
                                                    <div className="text-[10px] font-bold text-orange-700 bg-white p-2 rounded border border-orange-100">
                                                        {supplierInsight.suggestion}
                                                    </div>
                                                </div>
                                            )}
                                            <div className="space-y-3">
                                                {dashboardStats.worstSuppliers.map(([name, stat], i) => (
                                                    <div key={i} onClick={() => handleSearch(name)} className="flex flex-col p-3 rounded-lg bg-slate-50 hover:bg-orange-50 cursor-pointer transition-colors group border border-transparent hover:border-orange-100">
                                                        <div className="flex justify-between items-center mb-2">
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-xs font-mono font-bold text-slate-400">#{i+1}</span>
                                                                <span className="text-sm font-bold text-slate-700 group-hover:text-orange-700">{name}</span>
                                                            </div>
                                                            <span className="text-xs font-black text-slate-800 bg-white px-2 py-0.5 rounded shadow-sm border border-slate-100">{stat.total}</span>
                                                        </div>
                                                        <div className="flex gap-2 text-[10px] font-medium">
                                                            {stat.incomingFail > 0 && <span className="bg-red-100 text-red-600 px-1.5 rounded">进货: {stat.incomingFail}</span>}
                                                            {stat.engIssues > 0 && <span className="bg-blue-100 text-blue-600 px-1.5 rounded">厂内: {stat.engIssues}</span>}
                                                            {stat.asClaims > 0 && <span className="bg-orange-100 text-orange-600 px-1.5 rounded">售后: {stat.asClaims}</span>}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                                            <div className="flex items-center gap-2 mb-6">
                                                <div className="p-2 bg-blue-50 rounded-lg text-blue-600"><Factory className="w-5 h-5"/></div>
                                                <h3 className="text-lg font-bold text-slate-800">重点关注项目</h3>
                                            </div>
                                            <div className="flex flex-wrap gap-2">
                                                {dashboardStats.riskyProjects.map((p, i) => (
                                                    <button key={i} onClick={() => handleSearch(p.id)} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 hover:shadow-sm transition-all flex items-center gap-2">
                                                        {p.id}
                                                        <span className="bg-slate-200 text-slate-600 px-1.5 rounded-md text-[10px]">{p.score}</span>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Search Results */}
                            {searchResults.length > 0 && (
                                <div className="space-y-6">
                                    {/* AI Insight Card */}
                                    {(isAiThinking || aiInsight) && (
                                        <div className="bg-gradient-to-br from-indigo-50 to-white rounded-2xl border border-indigo-100 p-6 shadow-sm relative overflow-hidden animate-in fade-in slide-in-from-top-4">
                                            {/* ... AI Insight Content ... */}
                                            <div className="absolute top-0 right-0 p-6 opacity-5"><BrainCircuit className="w-32 h-32 text-indigo-600"/></div>
                                            <div className="relative z-10">
                                                <h3 className="text-sm font-black text-indigo-800 uppercase tracking-widest flex items-center gap-2 mb-3">
                                                    <Sparkles className="w-4 h-4"/> AI 深度洞察 (Deep Insight)
                                                </h3>
                                                {isAiThinking ? (
                                                    <div className="flex items-center gap-2 text-indigo-600 text-sm font-medium">
                                                        <Loader2 className="w-4 h-4 animate-spin"/> 正在分析故障模式...
                                                    </div>
                                                ) : (
                                                    <div className="space-y-2">
                                                        <p className="text-slate-700 text-sm leading-relaxed font-medium">{aiInsight?.summary}</p>
                                                        <div className="flex gap-4 mt-4 pt-4 border-t border-indigo-100/50">
                                                            {aiInsight?.riskLevel && (
                                                                <div className={`px-3 py-1 rounded-lg text-xs font-bold border ${aiInsight.riskLevel === 'High' ? 'bg-red-50 text-red-600 border-red-200' : 'bg-green-50 text-green-600 border-green-200'}`}>
                                                                    风险等级: {RISK_MAP[aiInsight.riskLevel] || aiInsight.riskLevel}
                                                                </div>
                                                            )}
                                                            {aiInsight?.suggestion && (
                                                                <div className="flex items-center gap-2 text-xs font-bold text-indigo-600">
                                                                    <TrendingUp className="w-3 h-3"/> 建议: {aiInsight.suggestion}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {/* Results Header */}
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider">{t('kb.resultsFor')} {searchResults.length} {t('kb.matches')}</h3>
                                        <button onClick={() => { setSearchResults([]); setSearchQuery(''); setHasPerformedSearch(false); setAiInsight(null); setUsedKeywords([]); }} className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1"><RotateCcw className="w-3 h-3"/> {t('action.clear')}</button>
                                    </div>

                                    {/* Result Cards */}
                                    <div className="space-y-4">
                                        {searchResults.map((item) => (
                                            <div key={`${item.type}-${item.id}`} className="bg-white p-5 rounded-xl border border-slate-100 hover:border-slate-300 hover:shadow-md transition-all group cursor-default">
                                                <div className="flex justify-between items-start mb-3">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${getTypeColor(item.type)}`}>
                                                            {TYPE_MAP[item.type] || item.type}
                                                        </span>
                                                        <span className="text-xs font-mono text-slate-400">{item.date}</span>
                                                    </div>
                                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${item.status === 'Open' || item.status === 'Fail' ? 'bg-red-50 text-red-600 border-red-100' : 'bg-green-50 text-green-600 border-green-100'}`}>
                                                        {STATUS_MAP[item.status] || item.status}
                                                    </span>
                                                </div>
                                                <h4 className="text-base font-bold text-slate-800 mb-2 group-hover:text-indigo-600 transition-colors">{item.title}</h4>
                                                <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed mb-4">{item.desc}</p>
                                                
                                                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs bg-slate-50/50 p-3 rounded-lg border border-slate-100">
                                                    <div>
                                                        <span className="text-[10px] text-slate-400 uppercase font-bold block mb-0.5">{t('table.order')}</span>
                                                        <span className="font-mono font-medium text-slate-700">{item.orderNo}</span>
                                                    </div>
                                                    <div>
                                                        <span className="text-[10px] text-slate-400 uppercase font-bold block mb-0.5">{t('table.project')}</span>
                                                        <span className="font-medium text-slate-700 truncate block" title={item.projectName}>{item.projectName}</span>
                                                    </div>
                                                    <div>
                                                        <span className="text-[10px] text-slate-400 uppercase font-bold block mb-0.5">{t('table.team')}</span>
                                                        <span className="font-medium text-slate-700 truncate block" title={item.team}>{item.team}</span>
                                                    </div>
                                                    <div>
                                                        <span className="text-[10px] text-slate-400 uppercase font-bold block mb-0.5">{t('table.loss')}</span>
                                                        <span className={`font-mono font-bold ${item.loss > 0 ? 'text-red-600' : 'text-slate-400'}`}>¥{formatCurrency(item.loss)}</span>
                                                    </div>
                                                </div>

                                                {item.solution && (
                                                    <div className="mt-3 text-xs text-slate-700 flex gap-2 items-start bg-green-50/50 p-2 rounded">
                                                        <CheckCircle2 className="w-3.5 h-3.5 text-green-500 shrink-0 mt-0.5"/>
                                                        <span className="italic">{item.solution}</span>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* No Results Search State */}
                            {searchResults.length === 0 && hasPerformedSearch && (
                                <div className="flex flex-col items-center justify-center h-64 text-slate-400">
                                    <Search className="w-12 h-12 mb-4 opacity-20"/>
                                    <p className="text-sm font-bold">{t('kb.noNotifications')}</p> 
                                    {/* Reusing existing translation or add new one later */}
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}

            {/* --- STANDARDS TAB --- */}
            {activeTab === 'standards' && (
                <div className="max-w-7xl mx-auto animate-in fade-in slide-in-from-right-4 flex gap-6 h-[calc(100vh-140px)]">
                    
                    {/* Left Sidebar: Categories */}
                    <div className="w-64 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden shrink-0">
                        <div className="h-[72px] flex items-center px-4 border-b border-slate-100 bg-slate-50">
                            <h3 className="font-bold text-slate-700 text-sm">{t('kb.docCategories')}</h3>
                        </div>
                        <div className="flex-1 overflow-y-auto p-2 space-y-1">
                            <button
                                onClick={() => setSelectedStandardCategory(null)}
                                className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors flex justify-between items-center ${
                                    selectedStandardCategory === null 
                                    ? 'bg-indigo-50 text-indigo-700' 
                                    : 'text-slate-600 hover:bg-slate-50'
                                }`}
                            >
                                {t('kb.allStandards')}
                                <span className="bg-white border px-1.5 rounded-md text-xs text-slate-400">{standards.length}</span>
                            </button>
                            {availableCategories.map(cat => {
                                const count = standards.filter((s: StandardDocument) => s.category === cat).length;
                                return (
                                    <button
                                        key={cat}
                                        onClick={() => setSelectedStandardCategory(cat)}
                                        className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors flex justify-between items-center ${
                                            selectedStandardCategory === cat 
                                            ? 'bg-indigo-50 text-indigo-700' 
                                            : 'text-slate-600 hover:bg-slate-50'
                                        }`}
                                    >
                                        <span className="truncate">{cat}</span>
                                        <span className="bg-white border px-1.5 rounded-md text-xs text-slate-400">{count}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Right Content: File List */}
                    <div className="flex-1 flex flex-col bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                        {/* Toolbar */}
                        <div className="h-[72px] flex justify-between items-center px-4 border-b border-slate-100">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-indigo-50 rounded-xl text-indigo-600">
                                    <FileText className="w-5 h-5"/>
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-slate-800">{selectedStandardCategory || t('kb.allStandards')}</h3>
                                    <p className="text-xs text-slate-400">{filteredStandards.length} {t('common.records')}</p>
                                </div>
                            </div>
                            <div className="flex gap-3 items-center">
                                <div className="relative group">
                                    <input
                                        type="text"
                                        list="category-suggestions"
                                        value={uploadCategory}
                                        onChange={(e) => setUploadCategory(e.target.value)}
                                        placeholder={t('kb.standardCategory')}
                                        className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 w-40"
                                    />
                                    <datalist id="category-suggestions">
                                        {availableCategories.map(cat => (
                                            <option key={cat} value={cat} />
                                        ))}
                                    </datalist>
                                </div>
                                <input 
                                    type="file" 
                                    ref={fileInputRef} 
                                    className="hidden" 
                                    onChange={handleFileChange}
                                    accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" 
                                />
                                <button 
                                    onClick={handleUploadClick}
                                    disabled={isUploading}
                                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-sm active:scale-95 disabled:opacity-50"
                                >
                                    {isUploading ? <Loader2 className="w-4 h-4 animate-spin"/> : <Upload className="w-4 h-4"/>}
                                    {t('kb.uploadStandard')}
                                </button>
                            </div>
                        </div>

                        {/* Table */}
                        <div className="flex-1 overflow-y-auto">
                            {filteredStandards.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                                    <FileText className="w-16 h-16 mb-4 opacity-20"/>
                                    <p className="text-sm font-medium">{t('kb.noStandards')}</p>
                                </div>
                            ) : (
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-slate-50 border-b border-slate-100 text-xs font-bold text-slate-500 uppercase tracking-wider sticky top-0 z-10">
                                        <tr>
                                            <th className="px-6 py-4">{t('kb.standardName')}</th>
                                            <th className="px-6 py-4">{t('kb.fileSize')}</th>
                                            <th className="px-6 py-4">{t('kb.uploadTime')}</th>
                                            <th className="px-6 py-4">{t('kb.uploader')}</th>
                                            <th className="px-6 py-4 text-right">{t('common.actions')}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {filteredStandards.map((doc: StandardDocument) => (
                                            <tr key={doc.id} className="hover:bg-slate-50/80 transition-colors group">
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="p-2 bg-slate-100 rounded-lg text-slate-500">
                                                            <File className="w-4 h-4"/>
                                                        </div>
                                                        <span className="font-bold text-slate-700 group-hover:text-indigo-600 transition-colors">{doc.name}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 font-mono text-slate-500 text-xs">
                                                    {formatFileSize(doc.size)}
                                                </td>
                                                <td className="px-6 py-4 text-slate-500 flex items-center gap-2">
                                                    <Calendar className="w-3.5 h-3.5 text-slate-400"/>
                                                    {safeDate(doc.createdAt)}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-2">
                                                        <UserIcon className="w-3.5 h-3.5 text-slate-400"/>
                                                        <span className="font-medium text-slate-600">{doc.uploadedBy}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <button 
                                                            onClick={() => setPreviewFile(doc)}
                                                            className="p-2 hover:bg-indigo-50 text-indigo-600 rounded-lg transition-colors" 
                                                            title={t('kb.preview')}
                                                        >
                                                            <Eye className="w-4 h-4"/>
                                                        </button>
                                                        <a 
                                                            href={doc.path} 
                                                            download 
                                                            className="p-2 hover:bg-green-50 text-green-600 rounded-lg transition-colors"
                                                            title={t('kb.download')}
                                                        >
                                                            <Download className="w-4 h-4"/>
                                                        </a>
                                                        <button 
                                                            onClick={() => handleDeleteStandard(doc.id)}
                                                            className="p-2 hover:bg-red-50 text-red-600 rounded-lg transition-colors"
                                                            title={t('action.delete')}
                                                        >
                                                            <Trash2 className="w-4 h-4"/>
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>

        {/* Preview Modal */}
        {previewFile && (
            <Modal
                isOpen={!!previewFile}
                onClose={() => setPreviewFile(null)}
                title={previewFile.name}
                maxWidth="max-w-6xl"
                className="h-[90vh]"
            >
                <div className="w-full h-full min-h-[600px] bg-slate-100 rounded-xl overflow-hidden border border-slate-200">
                    <iframe 
                        src={previewFile.path} 
                        className="w-full h-full" 
                        title="Document Preview"
                    />
                </div>
            </Modal>
        )}
    </div>
  );
};
