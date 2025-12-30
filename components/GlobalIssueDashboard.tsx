
import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { QualityRecord, AfterSalesRecord, InspectionRecord, DFMEARecord } from '../types';
import { Activity, Globe, AlertOctagon, ClipboardCheck, Package, Wrench, LifeBuoy, BrainCircuit, TrendingUp, Lock, ExternalLink, CheckCircle } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { dbService } from '../services/db';
import { analyticsService } from '../services/analyticsService';
import * as ReactRouterDOM from 'react-router-dom';
import { useApp } from '../contexts/AppContext';
import { StatCard, ChartCard, ProgressItem } from './common/DashboardWidgets';

// Import Modals for in-page editing
import { RecordModal } from './RecordModal';
import { AfterSalesModal } from './AfterSalesModal';
import { InspectionModal } from './InspectionModal';
import { DFMEAModal } from './DFMEAModal';

const { useNavigate, useOutletContext } = ReactRouterDOM;

export const GlobalIssueDashboard: React.FC = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { orders, currentUser, setOrder360Target } = useApp(); 
  const { currentYear } = useOutletContext<{ currentYear: number }>(); 

  const [loading, setLoading] = useState(false);
  const [activeProjectTab, setActiveProjectTab] = useState<'inProcess' | 'notStarted' | 'completed'>('inProcess');
  
  const [data, setData] = useState<{
      eng: QualityRecord[];
      as: AfterSalesRecord[];
      insp: InspectionRecord[];
      dfmea: DFMEARecord[];
  }>({ eng: [], as: [], insp: [], dfmea: [] });

  // Modal States for Critical Issues
  const [selectedEng, setSelectedEng] = useState<QualityRecord | null>(null);
  const [selectedAs, setSelectedAs] = useState<AfterSalesRecord | null>(null);
  const [selectedInsp, setSelectedInsp] = useState<InspectionRecord | null>(null);
  const [selectedDfmea, setSelectedDfmea] = useState<DFMEARecord | null>(null);

  // Extracted data loading function for reuse
  const loadData = useCallback(async () => {
      if (!currentUser) return;
      setLoading(true);
      try {
          const [eng, as, insp, allDfmea] = await Promise.all([
              dbService.getRecordsByYear(currentYear),
              dbService.getAfterSalesByYear(currentYear),
              dbService.getInspectionsByYear(currentYear),
              dbService.getAllDFMEARecords()
          ]);
          setData({ 
              eng: eng.filter(r => new Date(r.date).getFullYear() === currentYear), 
              as: as.filter(r => new Date(r.occurDate || r.createdAt).getFullYear() === currentYear), 
              insp: insp.filter(r => new Date(r.date).getFullYear() === currentYear), 
              dfmea: allDfmea.filter(r => new Date(r.createdAt).getFullYear() === currentYear) 
          });
      } catch (e) {
          console.error("Dashboard Data Fetch Error", e);
      } finally {
          setLoading(false);
      }
  }, [currentYear, currentUser]);

  useEffect(() => {
      loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    if (loading || !currentUser) return null;
    return analyticsService.calculateGlobalStats(data.eng, data.as, data.insp, data.dfmea, currentYear);
  }, [data, loading, currentYear, currentUser]);

  const projectOverview = useMemo(() => {
      return analyticsService.calculateProjectOverview(orders, data.insp);
  }, [orders, data.insp]);

  // Safe wrapper for 360 navigation
  const trigger360 = useCallback((orderNo: string) => {
      if (typeof setOrder360Target === 'function') {
          setOrder360Target(orderNo);
      }
  }, [setOrder360Target]);

  if (!currentUser) {
      return (
          <div className="h-full flex flex-col items-center justify-center bg-slate-50 text-slate-400 p-8">
              <div className="w-24 h-24 bg-white rounded-3xl shadow-sm flex items-center justify-center mb-6">
                  <Lock className="w-10 h-10 text-slate-300" />
              </div>
              <h2 className="text-2xl font-bold text-slate-700 mb-2">{t('app.name')}</h2>
              <p className="text-sm text-slate-500 mb-8 max-w-xs text-center">{t('auth.loginTitle')}</p>
          </div>
      );
  }

  if (loading && !stats) return <div className="p-10 text-center"><div className="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4"></div>Loading...</div>;

  // New Handler: Opens Modal instead of navigating
  const handleCriticalClick = (item: any) => {
      if (item.type === 'engineering') {
          const record = data.eng.find(r => r.id === item.id);
          if (record) setSelectedEng(record);
      } else if (item.type === 'aftersales') {
          const record = data.as.find(r => r.id === item.id);
          if (record) setSelectedAs(record);
      } else if (item.type === 'inspection') {
          const record = data.insp.find(r => r.id === item.id);
          if (record) setSelectedInsp(record);
      } else if (item.type === 'dfmea') {
          const record = data.dfmea.find(r => r.id === item.id);
          if (record) setSelectedDfmea(record);
      }
  };

  // Generic Refresh Handler
  const handleRefresh = async () => {
      await loadData();
  };

  return (
    <div className="flex flex-col h-full bg-slate-50/50">
        <div className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between sticky top-0 z-10 shadow-sm shrink-0">
            <div className="flex items-center gap-3">
                <div className="p-2 bg-rose-50 text-rose-600 rounded-lg border border-rose-100"><Globe className="w-5 h-5" /></div>
                <div><h2 className="text-lg font-bold text-slate-800">{t('global.title')} <span className="text-rose-600 font-mono">({currentYear})</span></h2><p className="text-xs text-slate-500">{t('global.subtitle')}</p></div>
            </div>
            {stats && (
                <div className="flex items-center gap-2 text-sm font-bold text-rose-600 bg-rose-50 px-3 py-1.5 rounded-full border border-rose-100 shadow-sm"><Activity className="w-4 h-4" /><span>{stats.totalActive} {t('global.activeIssues')}</span></div>
            )}
        </div>

        <div className="p-6 space-y-6 overflow-y-auto flex-1">
            {stats && (
                <>
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                    <StatCard title={t('nav.engineering')} value={stats.engOpenCount} subValue={t('global.openReports')} icon={Wrench} color="blue" onClick={() => navigate('/engineering', { state: { filters: { status: 'Open' } } })} />
                    <StatCard title={t('nav.aftersales')} value={stats.asOpenCount} subValue={t('global.openReports')} icon={LifeBuoy} color="green" onClick={() => navigate('/aftersales', { state: { filters: { status: 'Open' } } })} />
                    <StatCard title={t('nav.inspection')} value={stats.inspIssueCount} subValue={t('global.missingDocs')} icon={ClipboardCheck} color="orange" onClick={() => navigate('/inspection', { state: { filters: { docStatus: '无', category: 'Incoming' } } })} />
                    <StatCard title="DFMEA" value={stats.dfmeaOpenCount} subValue={stats.dfmeaHighRiskCount > 0 ? `${stats.dfmeaHighRiskCount} Risk` : t('global.dfmeaOpen')} icon={BrainCircuit} color="purple" onClick={() => navigate('/planning', { state: { filters: { tab: 'dfmea', status: 'Open' } } })} />
                    <StatCard title={t('nav.loss')} value={stats.totalActiveClaims} subValue={t('global.claims')} icon={TrendingUp} color="red" onClick={() => navigate('/loss', { state: { view: 'registry', filters: { status: 'Open' } } })} />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <ChartCard title={t('global.projectOverview')} icon={Package} className="lg:col-span-2 min-h-[400px]" action={<div className="flex bg-slate-100 p-1 rounded-lg">{(['inProcess', 'notStarted', 'completed'] as const).map(tab => (<button key={tab} onClick={() => setActiveProjectTab(tab)} className={`px-3 py-1.5 text-xs font-bold rounded-md transition ${activeProjectTab === tab ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>{t(`global.${tab}`)} <span className="opacity-60 ml-1">({projectOverview[tab].length})</span></button>))}</div>}>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto max-h-[400px] pr-2 scrollbar-thin">
                            {projectOverview[activeProjectTab].length === 0 ? (<div className="col-span-full text-center py-12 text-slate-400 text-sm bg-slate-50 rounded-xl border border-dashed border-slate-200">{t('common.noData')}</div>) : (
                                projectOverview[activeProjectTab].map((p: any) => (
                                    <div key={p.orderNumber} onClick={() => trigger360(p.orderNumber)} className="group p-4 bg-white border border-slate-100 rounded-2xl hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-500/5 transition-all cursor-pointer relative overflow-hidden">
                                        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"><ExternalLink className="w-3.5 h-3.5 text-indigo-400" /></div>
                                        <div className="flex justify-between items-center mb-3"><div className="flex items-center gap-3 overflow-hidden"><span className="font-mono text-[10px] font-black bg-slate-100 text-slate-600 px-2 py-0.5 rounded shadow-inner uppercase shrink-0">{p.orderNumber}</span><h4 className="font-black text-slate-800 truncate text-sm tracking-tight">{p.productName}</h4></div></div>
                                        <ProgressItem label={`${t('form.qty')}: ${p.quantity}`} value={`${p.progress}%`} percent={p.progress} color={p.progress >= 100 ? "bg-green-500" : "bg-indigo-500"} subLabel={`${t('order360.timeline')}: ${p.lastUpdate}`} />
                                    </div>
                                ))
                            )}
                        </div>
                    </ChartCard>

                    <div className="flex flex-col gap-6">
                        <ChartCard title={t('global.critical')} icon={AlertOctagon} className="flex-1">
                            <div className="overflow-y-auto max-h-[300px] scrollbar-thin -mx-4 px-4">
                                {stats.criticalList.length === 0 ? (<div className="p-8 text-center text-slate-400 text-xs italic">{t('global.noCritical')}</div>) : (
                                    stats.criticalList.map((item, i) => (
                                        <div key={i} onClick={() => handleCriticalClick(item)} className="py-3 border-b border-slate-50 hover:bg-red-50/30 cursor-pointer transition group last:border-0">
                                            <div className="flex justify-between text-[10px] mb-1"><span className={`font-bold px-1.5 py-0.5 rounded ${item.priority === 'High' ? 'bg-red-100 text-red-600' : 'bg-orange-100 text-orange-600'}`}>{t(`issueType.${item.type}`)}</span><span className="text-slate-400 font-mono">{new Date(item.date).toLocaleDateString()}</span></div>
                                            <div className="text-xs font-medium text-slate-700 line-clamp-2 group-hover:text-red-700 transition-colors">{item.title}</div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </ChartCard>
                        {stats.isCurrentYear ? (
                            <ChartCard title={t('global.monitor')} icon={Activity}>
                                <div className="space-y-1">
                                    {stats.inactiveProcesses.length === 0 ? (
                                        <div className="p-4 text-center text-green-600 text-xs flex items-center justify-center gap-2"><CheckCircle className="w-4 h-4"/> All Active</div>
                                    ) : (
                                        stats.inactiveProcesses.slice(0,5).map((p, i) => (
                                            <div key={i} className="flex justify-between items-center p-2 rounded hover:bg-slate-50 text-xs">
                                                <div className="font-medium text-slate-700">{p.process}</div>
                                                <div className="flex items-center gap-2">
                                                    <span className="bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-mono font-bold">{p.daysInactive}d</span>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </ChartCard>
                        ) : (
                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-center text-xs text-slate-400 italic">Monitor unavailable for historical years.</div>
                        )}
                    </div>
                </div>
                </>
            )}
        </div>

        {/* Modals for Quick Action */}
        <RecordModal 
            isOpen={!!selectedEng} 
            onClose={() => setSelectedEng(null)} 
            initialData={selectedEng}
            onSave={async (r) => { await dbService.saveRecord(r); setSelectedEng(null); handleRefresh(); }}
            onDelete={async (id) => { await dbService.deleteRecord(id); setSelectedEng(null); handleRefresh(); }}
            nextSerial={0}
            currentUser={currentUser}
        />

        <AfterSalesModal
            isOpen={!!selectedAs}
            onClose={() => setSelectedAs(null)}
            initialData={selectedAs}
            onSave={async (r) => { await dbService.saveAfterSalesRecord(r); setSelectedAs(null); handleRefresh(); }}
            onDelete={async (id) => { await dbService.deleteAfterSalesRecord(id); setSelectedAs(null); handleRefresh(); }}
            currentUser={currentUser}
        />

        <InspectionModal
            isOpen={!!selectedInsp}
            onClose={() => setSelectedInsp(null)}
            initialData={selectedInsp}
            defaultCategory={selectedInsp?.category || 'Manufacturing'}
            onSave={async (r) => { await dbService.saveInspectionRecord(r); setSelectedInsp(null); handleRefresh(); }}
            onDelete={async (id) => { await dbService.deleteInspectionRecord(id); setSelectedInsp(null); handleRefresh(); }}
            currentUser={currentUser}
        />

        <DFMEAModal
            isOpen={!!selectedDfmea}
            onClose={() => setSelectedDfmea(null)}
            initialData={selectedDfmea}
            onSave={async (r) => { await dbService.saveDFMEARecord(r); setSelectedDfmea(null); handleRefresh(); }}
            onDelete={async (id) => { await dbService.deleteDFMEARecord(id); setSelectedDfmea(null); handleRefresh(); }}
            currentUser={currentUser}
        />
    </div>
  );
};
