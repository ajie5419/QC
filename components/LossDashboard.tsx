
import React, { useMemo, useState, useEffect } from 'react';
import { QualityRecord, AfterSalesRecord } from '../types';
import { DollarSign, PieChart, TrendingUp, BarChart3, Filter, Calendar, Briefcase, XCircle, LayoutList, Gavel, ExternalLink, Activity, Loader2 } from 'lucide-react';
import { RecordModal } from './RecordModal';
import { AfterSalesModal } from './AfterSalesModal';
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';
import { safeDate } from '../utils/dateUtils';
import { analyticsService } from '../services/analyticsService';
import { formatCurrency } from '../utils/format';
import { TableContainer, Table, Thead, Tbody, Tr, Th, Td, TableEmpty } from './common/Table';
import { StatusBadge } from './common/StatusBadge';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useOutletContext, useLocation } from 'react-router-dom';
import { dbService } from '../services/db';

interface ClaimRow {
    type: 'Engineering' | 'AfterSales';
    id: string;
    date: string;
    serial: number;
    orderNo: string;
    subject: string;
    desc: string;
    claimAmount: number;
    dept: string;
    status: string;
    originalRecord: QualityRecord | AfterSalesRecord;
}

export const LossDashboard: React.FC = () => {
  const { currentUser } = useApp();
  const { t } = useLanguage();
  const { currentYear } = useOutletContext<{ currentYear: number }>();
  const location = useLocation();
  const queryClient = useQueryClient();
  
  // Parse navigation state (Deep Linking)
  const navState = location.state as { view?: 'dashboard' | 'registry'; filters?: { status?: string } } | undefined;

  // --- Data Fetching ---
  const { data: engineeringRecords = [], isLoading: isLoadingEng } = useQuery({
      queryKey: ['loss_engineering', currentYear],
      queryFn: () => dbService.getRecordsByYear(currentYear)
  });

  const { data: afterSalesRecords = [], isLoading: isLoadingAs } = useQuery({
      queryKey: ['loss_aftersales', currentYear],
      queryFn: () => dbService.getAfterSalesByYear(currentYear)
  });

  const isLoading = isLoadingEng || isLoadingAs;

  // --- View State ---
  const [activeTab, setActiveTab] = useState<'dashboard' | 'registry'>('dashboard');

  // --- Filter State ---
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filterDept, setFilterDept] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Sync state from navigation
  useEffect(() => {
      if (navState?.view) setActiveTab(navState.view);
      if (navState?.filters?.status) setStatusFilter(navState.filters.status);
  }, [navState]);

  // --- Edit Modal State ---
  const [editingEng, setEditingEng] = useState<QualityRecord | null>(null);
  const [editingAs, setEditingAs] = useState<AfterSalesRecord | null>(null);

  // --- Extract Unique Depts ---
  const uniqueDepts = useMemo(() => {
      const depts = new Set<string>();
      engineeringRecords.forEach(r => r.responsibleDepartment && depts.add(r.responsibleDepartment));
      afterSalesRecords.forEach(r => r.respDept && depts.add(r.respDept));
      return Array.from(depts).sort();
  }, [engineeringRecords, afterSalesRecords]);

  // --- Filtering Logic ---
  const filteredEngineering = useMemo(() => {
      return engineeringRecords.filter(r => {
          const rDate = safeDate(r.date);
          const matchDate = (!startDate || rDate >= startDate) && (!endDate || rDate <= endDate);
          const matchDept = !filterDept || r.responsibleDepartment === filterDept;
          const matchStatus = statusFilter === 'All' || r.status === statusFilter;
          return matchDate && matchDept && matchStatus;
      });
  }, [engineeringRecords, startDate, endDate, filterDept, statusFilter]);

  const filteredAfterSales = useMemo(() => {
      return afterSalesRecords.filter(r => {
          const rDate = safeDate(r.occurDate || r.createdAt);
          const matchDate = (!startDate || rDate >= startDate) && (!endDate || rDate <= endDate);
          const matchDept = !filterDept || r.respDept === filterDept;
          
          // Fix: For After Sales, 'Open' means anything NOT 'Closed'
          const matchStatus = statusFilter === 'All' || 
              (statusFilter === 'Open' ? r.claimStatus !== 'Closed' : r.claimStatus === statusFilter);
              
          return matchDate && matchDept && matchStatus;
      });
  }, [afterSalesRecords, startDate, endDate, filterDept, statusFilter]);


  // --- Analytics ---
  const stats = useMemo(() => {
      return analyticsService.calculateLossMetrics(filteredEngineering, filteredAfterSales);
  }, [filteredEngineering, filteredAfterSales]);

  const deptRanking = useMemo(() => {
      return analyticsService.calculateDeptRanking(filteredEngineering, filteredAfterSales, stats.totalLoss);
  }, [filteredEngineering, filteredAfterSales, stats.totalLoss]);

  // --- Registry Data ---
  const claimRegistry: ClaimRow[] = useMemo(() => {
      const rows: ClaimRow[] = [];
      filteredEngineering.forEach(r => {
          if (r.isClaim) {
              rows.push({
                  type: 'Engineering', id: r.id, date: safeDate(r.date), serial: r.serialNumber, orderNo: r.orderNumber,
                  subject: r.partName, desc: r.description, claimAmount: r.lossAmount || 0, dept: r.responsibleDepartment || '',
                  status: r.status, originalRecord: r
              });
          }
      });
      filteredAfterSales.forEach(r => {
          if (r.isClaim) {
              rows.push({
                  type: 'AfterSales', id: r.id, date: safeDate(r.occurDate || r.createdAt), serial: r.serialNumber, orderNo: r.orderNumber,
                  subject: r.projectName, desc: r.issueDescription, claimAmount: r.actualClaim || 0, dept: r.respDept || '',
                  status: r.claimStatus || 'Open', originalRecord: r
              });
          }
      });
      return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredEngineering, filteredAfterSales]);

  const clearFilters = () => {
      setStartDate('');
      setEndDate('');
      setFilterDept('');
      setStatusFilter('All');
  };

  const handleRefresh = () => {
      queryClient.invalidateQueries({ queryKey: ['loss_engineering'] });
      queryClient.invalidateQueries({ queryKey: ['loss_aftersales'] });
  };

  const hasFilters = startDate || endDate || filterDept || statusFilter !== 'All';
  const filterInputClass = "w-full border border-gray-200 rounded px-2 py-1.5 text-xs outline-none focus:border-blue-500 bg-white text-slate-900";

  const handleEdit = (row: ClaimRow) => {
      if (row.type === 'Engineering') {
          setEditingEng(row.originalRecord as QualityRecord);
      } else {
          setEditingAs(row.originalRecord as AfterSalesRecord);
      }
  };

  if (isLoading) return <div className="h-full flex items-center justify-center"><Loader2 className="w-8 h-8 text-blue-500 animate-spin" /></div>;

  return (
    <div className="flex flex-col h-full bg-slate-50/50">
        {/* Header & Filter Toolbar */}
        <div className="bg-white border-b border-gray-100 sticky top-0 z-10 shadow-sm shrink-0 flex flex-col">
            <div className="px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <div className="p-2 bg-red-50 text-red-600 rounded-lg border border-red-100"><DollarSign className="w-5 h-5"/></div>
                    <div>
                        <h2 className="text-lg font-bold text-slate-800">{t('loss.title')} <span className="text-xs font-mono text-slate-400">({currentYear})</span></h2>
                        <p className="text-xs text-slate-500">{t('loss.subtitle')}</p>
                    </div>
                </div>
                
                <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
                    <button onClick={() => setActiveTab('dashboard')} className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-md transition ${activeTab === 'dashboard' ? 'bg-white shadow-sm text-blue-700' : 'text-slate-500 hover:text-slate-700'}`}>
                        <PieChart className="w-4 h-4"/> {t('loss.dashboard')}
                    </button>
                    <button onClick={() => setActiveTab('registry')} className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-md transition ${activeTab === 'registry' ? 'bg-white shadow-sm text-purple-700' : 'text-slate-500 hover:text-slate-700'}`}>
                        <Gavel className="w-4 h-4"/> {t('loss.registry')}
                    </button>
                </div>
            </div>

            <div className="px-6 py-3 border-t border-gray-50 bg-gray-50/50 flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2 text-slate-700 text-sm font-bold bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm"><Filter className="w-4 h-4" /> {t('action.filter')}</div>
                    <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1"><Calendar className="w-3 h-3" /> {t('common.date')}</span>
                        <div className="flex items-center gap-1"><input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className={filterInputClass} /><span className="text-gray-300">-</span><input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className={filterInputClass} /></div>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1"><Briefcase className="w-3 h-3" /> {t('common.dept')}</span>
                        <select value={filterDept} onChange={e => setFilterDept(e.target.value)} className={filterInputClass + " min-w-[150px]"}>
                            <option value="">{t('status.all')}</option>{uniqueDepts.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1"><Activity className="w-3 h-3" /> {t('common.status')}</span>
                        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className={filterInputClass + " min-w-[100px]"}>
                            <option value="All">{t('status.all')}</option><option value="Open">{t('status.open')}</option><option value="Closed">{t('status.closed')}</option>
                        </select>
                    </div>
                </div>
                {hasFilters && <button onClick={clearFilters} className="px-3 py-1.5 text-xs text-red-600 bg-red-50 hover:bg-red-100 rounded-lg font-medium transition flex items-center gap-1.5"><XCircle className="w-3.5 h-3.5" /> {t('action.reset')}</button>}
            </div>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto flex-1">
            {activeTab === 'dashboard' && (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm relative overflow-hidden group">
                            <div className="relative z-10">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-2 bg-slate-100 rounded-lg text-slate-600 group-hover:bg-slate-200 transition"><DollarSign className="w-5 h-5"/></div>
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">{t('loss.totalLoss')}</span>
                                </div>
                                <div className="text-3xl font-black text-slate-800 tracking-tight mt-2 font-mono tabular-nums">¥{formatCurrency(stats.totalLoss)}</div>
                            </div>
                        </div>
                        <div className="bg-white p-6 rounded-xl border border-purple-200 shadow-sm relative overflow-hidden group hover:border-purple-300 transition-colors">
                            <div className="absolute right-0 top-0 p-4 opacity-5"><Gavel className="w-24 h-24 text-purple-600" /></div>
                            <div className="relative z-10">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-2 bg-purple-50 rounded-lg text-purple-600 group-hover:bg-purple-100 transition"><Gavel className="w-5 h-5"/></div>
                                    <span className="text-xs font-bold text-purple-600 uppercase tracking-widest">{t('loss.totalClaims')}</span>
                                </div>
                                <div className="text-3xl font-black text-purple-800 tracking-tight mt-2 font-mono tabular-nums">¥{formatCurrency(stats.totalClaimAmount)}</div>
                                <div className="mt-2 text-xs font-black text-purple-500 bg-purple-50 inline-block px-2 py-0.5 rounded-full">{stats.totalClaimCount} items flagged</div>
                            </div>
                        </div>
                        <div className="bg-white p-6 rounded-xl border border-blue-100 shadow-sm relative overflow-hidden">
                            <div className="relative z-10">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-2 bg-blue-50 rounded-lg text-blue-600"><Briefcase className="w-5 h-5"/></div>
                                    <span className="text-xs font-bold text-blue-400 uppercase tracking-widest">{t('loss.internal')}</span>
                                </div>
                                <div className="text-2xl font-black text-blue-700 tracking-tight mt-2 font-mono tabular-nums">¥{formatCurrency(stats.internalLoss)}</div>
                                <div className="mt-2 text-xs font-black text-blue-400">{stats.internalShare.toFixed(1)}%</div>
                            </div>
                        </div>
                        <div className="bg-white p-6 rounded-xl border border-orange-100 shadow-sm relative overflow-hidden">
                            <div className="relative z-10">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-2 bg-orange-50 rounded-lg text-orange-600"><TrendingUp className="w-5 h-5"/></div>
                                    <span className="text-xs font-bold text-orange-400 uppercase tracking-widest">{t('loss.external')}</span>
                                </div>
                                <div className="text-2xl font-black text-orange-700 tracking-tight mt-2 font-mono tabular-nums">¥{formatCurrency(stats.externalLoss)}</div>
                                <div className="mt-2 text-xs font-black text-orange-400">{stats.externalShare.toFixed(1)}%</div>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col col-span-1">
                            <h3 className="text-sm font-bold text-slate-700 mb-6 flex items-center gap-2"><PieChart className="w-4 h-4 text-slate-400" /> {t('loss.composition')}</h3>
                            <div className="flex-1 flex flex-col justify-center gap-6">
                                <div><div className="flex justify-between text-xs mb-2"><span className="font-bold text-blue-700">{t('loss.internal')}</span><span className="text-slate-500">{stats.internalShare.toFixed(1)}%</span></div><div className="w-full bg-slate-100 rounded-full h-4 overflow-hidden"><div className="h-full bg-blue-500" style={{ width: `${stats.internalShare}%` }}></div></div></div>
                                <div><div className="flex justify-between text-xs mb-2"><span className="font-bold text-orange-700">{t('loss.external')}</span><span className="text-slate-500">{stats.externalShare.toFixed(1)}%</span></div><div className="w-full bg-slate-100 rounded-full h-4 overflow-hidden"><div className="h-full bg-orange-500" style={{ width: `${stats.externalShare}%` }}></div></div></div>
                            </div>
                        </div>
                        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col col-span-2">
                            <h3 className="text-sm font-bold text-slate-700 mb-6 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-slate-400" /> {t('loss.deptRanking')}</h3>
                            <div className="flex-1 overflow-y-auto pr-2 scrollbar-thin">
                                <div className="space-y-4">
                                    {deptRanking.map((item, index) => (
                                        <div key={item.name} className="flex items-center text-xs group">
                                            <div className="w-8 text-slate-400 font-mono font-bold text-right mr-3">#{index + 1}</div>
                                            <div className="w-32 font-medium text-slate-700 truncate">{item.name}</div>
                                            <div className="flex-1 mx-3"><div className="w-full bg-slate-100 rounded-full h-2"><div className="h-full rounded-full bg-slate-600 group-hover:bg-slate-800" style={{ width: `${(item.value / (deptRanking[0]?.value || 1)) * 100}%` }}></div></div></div>
                                            <div className="w-24 text-right font-mono font-bold text-slate-600">¥{formatCurrency(item.value)}</div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {activeTab === 'registry' && (
                <div className="h-full">
                    <TableContainer className="border-slate-200">
                        <Table>
                            <Thead>
                                <tr>
                                    <Th className="w-16 text-center">{t('table.serial')}</Th>
                                    <Th className="w-28 text-center">{t('table.date')}</Th>
                                    <Th className="w-32 text-center">{t('table.order')}</Th>
                                    <Th className="w-48">{t('loss.subject')}</Th>
                                    <Th className="min-w-[200px]">{t('table.desc')}</Th>
                                    <Th className="w-32 text-center">{t('loss.amount')}</Th>
                                    <Th className="w-32 text-center">{t('table.dept')}</Th>
                                    <Th className="w-24 text-center">{t('table.status')}</Th>
                                    <Th className="w-16 text-center">{t('action.view')}</Th>
                                </tr>
                            </Thead>
                            <Tbody>
                                {claimRegistry.length === 0 ? <TableEmpty colSpan={9} message={t('loss.noClaims')} /> : claimRegistry.map((row) => (
                                    <Tr key={`${row.type}-${row.id}`} onClick={() => handleEdit(row)}>
                                        <Td className="text-center font-mono text-slate-400">{row.serial}</Td>
                                        <Td className="text-center font-mono">{row.date}</Td>
                                        <Td className="text-center font-bold text-slate-600">{row.orderNo}</Td>
                                        <Td className="font-bold text-slate-800">{row.subject}</Td>
                                        <Td className="text-slate-500 italic truncate max-w-xs">{row.desc}</Td>
                                        <Td className={`text-center font-mono font-black ${row.type === 'Engineering' ? 'text-red-600' : 'text-orange-600'}`}>¥{formatCurrency(row.claimAmount)}</Td>
                                        <Td className="text-center font-medium text-slate-600">{row.dept}</Td>
                                        <Td className="text-center"><StatusBadge status={row.status} /></Td>
                                        <Td className="text-center"><div className="flex justify-center text-indigo-400 hover:text-indigo-600"><ExternalLink className="w-4 h-4" /></div></Td>
                                    </Tr>
                                ))}
                            </Tbody>
                        </Table>
                    </TableContainer>
                </div>
            )}
        </div>

        <RecordModal 
            isOpen={!!editingEng} 
            onClose={() => setEditingEng(null)} 
            initialData={editingEng} 
            currentUser={currentUser} 
            onSave={async (r) => { await dbService.saveRecord(r); setEditingEng(null); handleRefresh(); }} 
            onDelete={() => setEditingEng(null)} 
            nextSerial={0} 
        />
        <AfterSalesModal 
            isOpen={!!editingAs} 
            onClose={() => setEditingAs(null)} 
            initialData={editingAs} 
            currentUser={currentUser} 
            onSave={async (r) => { await dbService.saveAfterSalesRecord(r); setEditingAs(null); handleRefresh(); }} 
            onDelete={() => setEditingAs(null)} 
        />
    </div>
  );
};
