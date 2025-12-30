
import React, { useState, useMemo, useEffect } from 'react';
import { InspectionRecord, QualityRecord, Order } from '../types';
import { Calendar, Printer, Plus, Trash2, Save, FileText } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { dbService } from '../services/db';
import { getTodayDate } from '../utils/dateUtils';
import { useApp } from '../contexts/AppContext';

interface DailyReportViewProps {
  orders: Order[];
}

interface ManualQmItem {
  id: string;
  type: string;
  content: string;
}

export const DailyReportView: React.FC<DailyReportViewProps> = ({ 
  orders
}) => {
  const { t } = useLanguage();
  const { currentUser } = useApp();
  
  const [reportDate, setReportDate] = useState(() => getTodayDate());

  const [dailyWork, setDailyWork] = useState<InspectionRecord[]>([]);
  const [dailyIssues, setDailyIssues] = useState<QualityRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const [personalGrowth, setPersonalGrowth] = useState('');
  const [qmItems, setQmItems] = useState<ManualQmItem[]>([]);

  useEffect(() => {
      setQmItems([
          { id: '1', type: t('report.defaultRoutine'), content: '' }
      ]);
  }, [t]);

  useEffect(() => {
      const loadDailyData = async () => {
          setIsLoading(true);
          try {
              const year = parseInt(reportDate.substring(0, 4));
              const [allInsp, allEng] = await Promise.all([
                  dbService.getInspectionsByYear(year),
                  dbService.getRecordsByYear(year)
              ]);
              
              setDailyWork(allInsp.filter(r => r.date === reportDate));
              
              // Issues logic: Show issues created today OR issues that are still OPEN regardless of date (backlog)
              setDailyIssues(allEng.filter(r => r.status === 'Open' || r.date === reportDate));
          } catch (e) {
              console.error(e);
          } finally {
              setIsLoading(false);
          }
      };
      loadDailyData();
  }, [reportDate]);

  // Group Daily Work by Order Number
  const groupedWork = useMemo(() => {
      const groups: Record<string, InspectionRecord[]> = {};
      dailyWork.forEach(r => {
          const key = r.orderNumber || 'Unknown';
          if (!groups[key]) groups[key] = [];
          groups[key].push(r);
      });

      return Object.values(groups).map(group => {
          const first = group[0];
          
          // Combine distinct part names
          const parts = Array.from(new Set(group.map(r => r.partName || r.itemName).filter(Boolean)));
          const partStr = parts.join(', ');

          // Combine distinct processes
          const processes = Array.from(new Set(group.map(r => {
              return r.category === 'Manufacturing' ? r.processName : (r.incomingType || r.category);
          }).filter(Boolean)));
          
          // Format: PartName [Process1、Process2检验]
          const processStr = processes.length > 0 ? `[${processes.join('、')}检验]` : '';
          
          return { 
              ...first, 
              _displayContent: `${partStr} ${processStr}`,
              _groupSize: group.length
          };
      });
  }, [dailyWork]);

  const addQmItem = () => {
    setQmItems([...qmItems, { id: Date.now().toString(), type: '', content: '' }]);
  };

  const removeQmItem = (id: string) => {
    setQmItems(qmItems.filter(i => i.id !== id));
  };

  const updateQmItem = (id: string, field: 'type' | 'content', value: string) => {
    setQmItems(qmItems.map(i => i.id === id ? { ...i, [field]: value } : i));
  };

  const handlePrint = () => {
    window.print();
  };

  const getProjectName = (record: InspectionRecord) => {
      if (record.projectName) return record.projectName;
      const order = orders.find(o => o.orderNumber === record.orderNumber);
      return order ? order.productName : record.orderNumber; 
  };

  const tableBorder = "border border-slate-900";
  const cellPadding = "p-3 text-sm text-slate-800";
  const headerBg = "bg-slate-100 print:bg-slate-200";
  const cellBase = "p-3 text-sm"; 

  const workRows = Math.max(groupedWork.length, 1);
  const issueRows = Math.max(dailyIssues.length, 1);
  const qmRows = Math.max(qmItems.length, 1);

  return (
    <div className="flex flex-col h-full bg-slate-50/50 relative">
      <div className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between sticky top-0 z-20 print:hidden shadow-sm">
        <div className="flex items-center gap-4">
           <div className="p-2 bg-cyan-50 text-cyan-600 rounded-lg border border-cyan-100">
              <FileText className="w-5 h-5" />
           </div>
           <div>
              <h2 className="text-lg font-bold text-slate-800">{t('report.title')}</h2>
              <p className="text-xs text-slate-500">{t('report.subtitle')}</p>
           </div>
           <div className="h-8 w-px bg-slate-200 mx-2"></div>
           <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5 shadow-sm">
              <Calendar className="w-4 h-4 text-slate-400" />
              <input 
                type="date" 
                value={reportDate} 
                onChange={(e) => setReportDate(e.target.value)} 
                className="text-sm font-medium text-slate-700 outline-none bg-transparent"
              />
           </div>
           {isLoading && <span className="text-xs text-slate-400 animate-pulse">Loading data...</span>}
        </div>
        <button onClick={handlePrint} className="flex items-center gap-2 px-4 py-2 bg-slate-800 text-white rounded-lg text-sm font-medium hover:bg-slate-900 transition shadow-md active:scale-95">
          <Printer className="w-4 h-4" /> {t('action.print')}
        </button>
      </div>

      <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
        <div className="w-full lg:w-80 bg-white border-r border-gray-100 overflow-y-auto p-4 print:hidden z-10 shadow-[4px_0_24px_rgba(0,0,0,0.02)]">
            <h3 className="font-bold text-slate-800 mb-4 text-sm uppercase tracking-wider">{t('report.manualEntry')}</h3>
            <div className="mb-6">
                <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-bold text-slate-500">{t('report.qualityMgmt')}</label>
                    <button onClick={addQmItem} className="p-1 hover:bg-slate-100 rounded text-blue-600"><Plus className="w-3 h-3"/></button>
                </div>
                <div className="space-y-3">
                    {qmItems.map((item, idx) => (
                        <div key={item.id} className="p-3 bg-slate-50 rounded-lg border border-slate-100 relative group">
                            <button onClick={() => removeQmItem(item.id)} className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-600"><Trash2 className="w-3 h-3"/></button>
                            <input type="text" placeholder="Type" value={item.type} onChange={(e) => updateQmItem(item.id, 'type', e.target.value)} className="w-full text-xs font-bold bg-transparent border-b border-slate-200 mb-1 focus:border-blue-400 outline-none pb-1"/>
                            <textarea placeholder="Content..." value={item.content} onChange={(e) => updateQmItem(item.id, 'content', e.target.value)} className="w-full text-xs bg-transparent outline-none resize-none text-slate-600" rows={2}/>
                        </div>
                    ))}
                </div>
            </div>
            <div>
                <label className="block text-xs font-bold text-slate-500 mb-2">{t('report.personalGrowth')}</label>
                <textarea value={personalGrowth} onChange={(e) => setPersonalGrowth(e.target.value)} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-100 outline-none resize-none" rows={6} placeholder="Learning notes..."/>
            </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-slate-100/50 p-8 print:p-0 print:bg-white flex justify-center">
            <div className="bg-white shadow-xl print:shadow-none w-full max-w-[210mm] min-h-[297mm] p-10 print:p-8 print:w-full relative">
                <div className="flex justify-between items-end mb-6 pb-2 border-b-2 border-slate-900">
                    <div>
                        <h1 className="text-3xl font-black text-slate-900 tracking-tight uppercase">{t('report.title')}</h1>
                        <p className="text-sm text-slate-500 uppercase tracking-[0.2em] mt-1">{t('report.subtitle')}</p>
                    </div>
                    <div className="text-right">
                        <div className="text-sm font-bold text-slate-700">{t('report.reporter')}: <span className="font-mono text-base">{currentUser?.username || 'Guest'}</span></div>
                        <div className="text-sm font-bold text-slate-700">{t('report.reportDate')}: <span className="font-mono text-base">{reportDate}</span></div>
                    </div>
                </div>

                <div className="mt-0">
                    <table className={`w-full border-collapse border-2 border-slate-900 text-center`}>
                        <tbody>
                            <tr className={headerBg}>
                                <td rowSpan={workRows + 1} className={`${tableBorder} ${cellPadding} w-16 font-black bg-slate-100 print:bg-slate-200`}><span className="writing-mode-vertical text-base tracking-widest block mx-auto py-6">{t('report.dailyWork')}</span></td>
                                <td className={`${tableBorder} ${cellPadding} font-bold w-40 uppercase tracking-wide`}>{t('report.project')}</td>
                                <td className={`${tableBorder} ${cellPadding} font-bold w-32 uppercase tracking-wide`}>{t('common.order')}</td>
                                <td className={`${tableBorder} ${cellPadding} font-bold uppercase tracking-wide`}>{t('report.content')}</td>
                                <td className={`${tableBorder} ${cellPadding} font-bold w-24 uppercase tracking-wide`}>{t('report.result')}</td>
                            </tr>
                            {groupedWork.length > 0 ? groupedWork.map((r, i) => (
                                <tr key={i}>
                                    <td className={`${tableBorder} ${cellPadding} font-medium`}>{getProjectName(r)}</td>
                                    <td className={`${tableBorder} ${cellPadding} font-mono`}>{r.orderNumber}</td>
                                    <td className={`${tableBorder} ${cellPadding} text-left`}>
                                        {/* Display combined content string */}
                                        <div className="font-bold text-sm">{r._displayContent}</div>
                                        {r.remarks && <div className="text-xs text-slate-500 mt-1 italic">{r.remarks}</div>}
                                    </td>
                                    <td className={`${tableBorder} ${cellPadding}`}>{t('report.qualified')}</td>
                                </tr>
                            )) : (<tr><td className={`${tableBorder} ${cellPadding} text-slate-400 italic`} colSpan={4} style={{ height: '40px' }}>{t('report.none')}</td></tr>)}

                            <tr className={headerBg}>
                                <td rowSpan={issueRows + 1} className={`${tableBorder} ${cellPadding} font-black bg-slate-100 print:bg-slate-200`}><span className="writing-mode-vertical text-base tracking-widest block mx-auto py-6">{t('report.existingIssues')}</span></td>
                                <td className={`${tableBorder} ${cellPadding} font-bold uppercase tracking-wide`}>{t('report.disposition')}</td>
                                <td className={`${tableBorder} ${cellPadding} font-bold uppercase tracking-wide`}>{t('form.product')} / {t('common.order')}</td>
                                <td className={`${tableBorder} ${cellPadding} font-bold uppercase tracking-wide`}>{t('report.issueDesc')}</td>
                                <td className={`${tableBorder} ${cellPadding} font-bold uppercase tracking-wide`}>{t('report.respDept')}</td>
                            </tr>
                            {issueRows > 0 && dailyIssues.length > 0 ? dailyIssues.map((r, i) => (
                                <tr key={i}>
                                    {/* Disposition now shows Solution instead of Status */}
                                    <td className={`${tableBorder} ${cellBase} text-left text-xs leading-tight`}>
                                        {r.solution ? r.solution : <span className="text-red-500 font-bold">未处置</span>}
                                    </td>
                                    <td className={`${tableBorder} ${cellPadding}`}>{r.partName}<br/><span className="text-xs font-mono text-slate-500">{r.orderNumber}</span></td>
                                    <td className={`${tableBorder} ${cellBase} text-left font-medium text-slate-700`}>{r.description}</td>
                                    <td className={`${tableBorder} ${cellPadding}`}>{r.responsibleDepartment}</td>
                                </tr>
                            )) : (<tr><td className={`${tableBorder} ${cellPadding}`}>-</td><td className={`${tableBorder} ${cellPadding}`}>-</td><td className={`${tableBorder} ${cellPadding} text-slate-400 italic`}>{t('report.noIssues')}</td><td className={`${tableBorder} ${cellPadding}`}>-</td></tr>)}

                            {qmItems.map((item, i) => (
                                <tr key={item.id}>
                                    {i === 0 && (<td rowSpan={qmRows} className={`${tableBorder} ${cellPadding} font-black bg-slate-100 print:bg-slate-200`}><span className="writing-mode-vertical text-base tracking-widest block mx-auto py-6">{t('report.qualityMgmt')}</span></td>)}
                                    <td className={`${tableBorder} ${cellPadding} font-bold text-left pl-4`}>{item.type || '-'}</td>
                                    <td colSpan={3} className={`${tableBorder} ${cellPadding} text-left pl-4 align-top`}>{item.content}</td>
                                </tr>
                            ))}
                            {qmItems.length === 0 && (<tr><td className={`${tableBorder} ${cellPadding} font-bold bg-slate-100 print:bg-slate-200`}>{t('report.qualityMgmt')}</td><td colSpan={4} className={`${tableBorder} ${cellPadding}`}></td></tr>)}

                            <tr>
                                <td className={`${tableBorder} ${cellPadding} font-black bg-slate-100 print:bg-slate-200 h-24`}><span className="writing-mode-vertical text-base tracking-widest block mx-auto">{t('report.personalGrowth')}</span></td>
                                <td colSpan={4} className={`${tableBorder} ${cellPadding} text-left align-top whitespace-pre-wrap p-4`}>{personalGrowth}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                
                <div className="mt-12 flex justify-between px-10 print:mt-16">
                    <div className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                        {t('report.supervisor')}: <span className="inline-block border-b border-slate-400 w-48 ml-2"></span>
                    </div>
                    <div className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                        {t('report.signature')}: <span className="inline-block border-b border-slate-400 w-48 ml-2"></span>
                    </div>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};
