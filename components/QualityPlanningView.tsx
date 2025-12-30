
import React, { useState, useEffect, useMemo } from 'react';
import * as ReactRouterDOM from 'react-router-dom';
import { QualityPlan, DFMEARecord } from '../types';
import { dbService } from '../services/db';
import { QualityPlanModal } from './QualityPlanModal';
import { DFMEAModal } from './DFMEAModal'; // Import Modal
import { DFMEAView } from './DFMEAView';
import { ClosedLoopManager } from './ClosedLoopManager';
import { Plus, Search, Layers, FileText, ClipboardCheck, BrainCircuit, ChevronRight, BookOpen, Archive } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useApp } from '../contexts/AppContext';
import { useStandardCRUD } from '../hooks/useStandardCRUD';
import { usePermission } from '../hooks/usePermission';
import { PERMISSIONS } from '../constants/permissions';
import { Button } from './common/Button';

const { useOutletContext, useLocation } = ReactRouterDOM;

interface QualityPlanningViewProps {
  initialFilters?: { tab?: string; status?: string; highRisk?: boolean; timestamp: number };
}

export const QualityPlanningView: React.FC<QualityPlanningViewProps> = ({ initialFilters }) => {
  const { t } = useLanguage();
  const { currentUser } = useApp();
  const { currentYear } = useOutletContext<{ currentYear: number }>(); 
  const location = useLocation();

  // Merge filters from props and router state (for dashboard navigation)
  const effectiveFilters = useMemo(() => {
      const stateFilters = location.state?.filters || {};
      return { ...initialFilters, ...stateFilters };
  }, [initialFilters, location.state]);

  const [searchQuery, setSearchQuery] = useState('');
  
  // Archive toggle state
  const [showArchived, setShowArchived] = useState(false);

  // Plan Modal
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<QualityPlan | null>(null);
  
  // DFMEA Modal (Triggered from Lessons Learned)
  const [isDFMEAModalOpen, setIsDFMEAModalOpen] = useState(false);
  const [prefilledDFMEA, setPrefilledDFMEA] = useState<Partial<DFMEARecord> | null>(null);

  const [activeTab, setActiveTab] = useState<'plans' | 'dfmea' | 'lessons'>('plans');
  
  const canEdit = usePermission(PERMISSIONS.PLANNING);

  // Use Standard CRUD for plans - fetches all then filters client side for search
  const { data: plans = [], save, remove } = useStandardCRUD<QualityPlan>({
      queryKey: ['plans', currentYear],
      fetcher: async () => {
          const data = await dbService.getAllQualityPlans();
          return data.filter(p => new Date(p.createdAt).getFullYear() === currentYear);
      },
      saver: dbService.saveQualityPlan.bind(dbService),
      deleter: dbService.deleteQualityPlan.bind(dbService),
      onSuccess: () => setIsPlanModalOpen(false)
  });

  const { save: saveDFMEA } = useStandardCRUD<DFMEARecord>({
        queryKey: ['dfmeaAll'], // Dummy key, we just want the saver function access
        fetcher: () => Promise.resolve([]),
        saver: dbService.saveDFMEARecord.bind(dbService),
        deleter: async () => {}, 
        onSuccess: () => setIsDFMEAModalOpen(false)
  });

  // Handle Tab Switching based on Filters
  useEffect(() => {
      if (effectiveFilters) {
          if (effectiveFilters.tab === 'dfmea') setActiveTab('dfmea');
          else if (effectiveFilters.tab === 'lessons') setActiveTab('lessons');
          else if (effectiveFilters.tab === 'plans') setActiveTab('plans');
          // If no specific tab requested, keep current or default
      }
  }, [effectiveFilters]);

  const openNewPlan = () => {
      setEditingPlan(null);
      setIsPlanModalOpen(true);
  };

  const openEditPlan = (plan: QualityPlan) => {
      setEditingPlan(plan);
      setIsPlanModalOpen(true);
  };

  const handleConvertToDFMEA = (data: Partial<DFMEARecord>) => {
      setPrefilledDFMEA(data);
      setIsDFMEAModalOpen(true);
  };

  const filteredPlans = useMemo(() => {
      if (!plans || !Array.isArray(plans)) return [];
      const q = searchQuery.toLowerCase();
      
      // Filter based on Archive toggle
      let filtered = showArchived 
          ? plans.filter(p => p.planStatus === 'Archived') 
          : plans.filter(p => p.planStatus !== 'Archived');

      // Filter based on Search
      if (q) {
          filtered = filtered.filter(p => 
            (p.orderNumber || '').toLowerCase().includes(q) ||
            (p.projectName || '').toLowerCase().includes(q) ||
            (p.customer || '').toLowerCase().includes(q)
          );
      }
      return filtered;
  }, [plans, searchQuery, showArchived]);

  return (
    <div className="flex flex-col h-full bg-slate-50/50">
        <div className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between sticky top-0 z-20">
            <div className="flex items-center gap-4">
                <div className="p-2 bg-slate-800 text-white rounded-lg shadow-sm">
                    <Layers className="w-5 h-5" />
                </div>
                <div>
                    <h2 className="text-lg font-bold text-slate-800">{t('planning.title')} <span className="text-xs font-mono text-slate-400">({currentYear})</span></h2>
                    <p className="text-xs text-slate-500">{t('planning.subtitle')}</p>
                </div>
                
                <div className="ml-8 flex bg-slate-100 p-1 rounded-lg border border-slate-200">
                    <button 
                        onClick={() => setActiveTab('plans')}
                        className={`flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-md transition ${activeTab === 'plans' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        <ClipboardCheck className="w-4 h-4"/> {t('planning.controlPlans')}
                    </button>
                    <button 
                        onClick={() => setActiveTab('dfmea')}
                        className={`flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-md transition ${activeTab === 'dfmea' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        <BrainCircuit className="w-4 h-4"/> {t('planning.dfmea')}
                    </button>
                    <button 
                        onClick={() => setActiveTab('lessons')}
                        className={`flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-md transition ${activeTab === 'lessons' ? 'bg-white shadow-sm text-green-600' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        <BookOpen className="w-4 h-4"/> {t('planning.lessons')}
                    </button>
                </div>
            </div>
            
            <div className="flex gap-3">
                {activeTab !== 'lessons' && (
                    <button 
                        onClick={() => setShowArchived(!showArchived)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold border transition-colors ${showArchived ? 'bg-slate-100 border-slate-300 text-slate-700 shadow-inner' : 'bg-white border-dashed border-slate-300 text-slate-400 hover:text-slate-600'}`}
                        title={showArchived ? t('planning.hideArchived') : t('planning.viewArchived')}
                    >
                        <Archive className="w-4 h-4" />
                        <span className="hidden sm:inline">{showArchived ? t('planning.archivedTitle') : t('action.archive')}</span>
                    </button>
                )}

                {activeTab === 'plans' && (
                    <div className="relative group">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-slate-600 transition-colors" />
                        <input 
                            type="text" 
                            value={searchQuery} 
                            onChange={e => setSearchQuery(e.target.value)}
                            placeholder={t('action.search')}
                            className="pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white focus:ring-2 focus:ring-slate-200 outline-none transition-all w-64"
                        />
                    </div>
                )}
                
                {canEdit && activeTab === 'plans' && !showArchived && (
                    <Button variant="primary" size="sm" icon={Plus} onClick={openNewPlan}>
                        {t('planning.newPlan')}
                    </Button>
                )}
            </div>
        </div>

        <div className="flex-1 overflow-hidden relative">
            {activeTab === 'plans' ? (
                <div className="h-full overflow-y-auto p-6">
                    {showArchived && (
                        <div className="mb-4 p-3 bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-500 flex items-center gap-2">
                            <Archive className="w-4 h-4"/> {t('planning.archivedTitle')} - {t('planning.controlPlans')}
                        </div>
                    )}
                    <div className="grid grid-cols-1 gap-4">
                        {filteredPlans.length === 0 ? (
                            <div className="text-center py-20 text-slate-400">
                                <Layers className="w-16 h-16 mx-auto mb-4 opacity-20"/>
                                <p>{t('planning.noPlans')}</p>
                            </div>
                        ) : (
                            filteredPlans.map(plan => {
                                const totalDocs = plan.documents?.length || 0;
                                const approvedDocs = plan.documents?.filter(d => d.status === 'Approved').length || 0;
                                const totalITP = plan.itpItems?.length || 0;
                                const completedITP = plan.itpItems?.filter(i => i.status === 'Completed').length || 0;
                                const itpPercent = totalITP > 0 ? (completedITP / totalITP) * 100 : 0;

                                return (
                                    <div 
                                        key={plan.id}
                                        onClick={() => openEditPlan(plan)}
                                        className={`bg-white rounded-xl border p-5 shadow-sm hover:shadow-md transition-all cursor-pointer group ${plan.planStatus === 'Archived' ? 'border-slate-200 bg-slate-50/50 opacity-75' : 'border-slate-200 hover:border-slate-300'}`}
                                    >
                                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                            <div className="flex-1">
                                                <div className="flex items-center gap-3 mb-1">
                                                    <span className="font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-sm">{plan.orderNumber}</span>
                                                    <h3 className="font-bold text-lg text-slate-800 group-hover:text-blue-700 transition-colors">{plan.projectName}</h3>
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                                        plan.planStatus === 'Active' ? 'bg-green-50 text-green-700 border-green-200' : 
                                                        plan.planStatus === 'Completed' ? 'bg-slate-100 text-slate-600 border-slate-200' : 
                                                        plan.planStatus === 'Archived' ? 'bg-slate-100 text-slate-400 border-slate-200' :
                                                        'bg-amber-50 text-amber-600 border-amber-200'
                                                    }`}>
                                                        {plan.planStatus === 'Archived' ? t('status.archived') : plan.planStatus}
                                                    </span>
                                                </div>
                                                <div className="text-sm text-slate-500 flex gap-4">
                                                    <span>{t('planning.customer')}: {plan.customer}</span>
                                                    <span>{t('planning.preparedBy')}: {plan.preparedBy}</span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-8 min-w-[300px]">
                                                <div className="flex-1">
                                                    <div className="flex justify-between text-xs mb-1">
                                                        <span className="text-slate-500 font-medium flex items-center gap-1"><FileText className="w-3 h-3"/> {t('planning.docs')}</span>
                                                        <span className="font-mono text-slate-700">{totalDocs} items</span>
                                                    </div>
                                                </div>

                                                <div className="flex-1">
                                                    <div className="flex justify-between text-xs mb-1">
                                                        <span className="text-slate-500 font-medium flex items-center gap-1"><ClipboardCheck className="w-3 h-3"/> {t('planning.itp')}</span>
                                                        <span className="font-mono text-slate-700">{completedITP}/{totalITP}</span>
                                                    </div>
                                                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                        <div className="h-full bg-green-500 rounded-full" style={{ width: `${itpPercent}%` }}></div>
                                                    </div>
                                                </div>
                                            </div>
                                            <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-500 transition-transform group-hover:translate-x-1" />
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            ) : activeTab === 'lessons' ? (
                <ClosedLoopManager onConvertToDFMEA={handleConvertToDFMEA} />
            ) : (
                <DFMEAView 
                    currentUser={currentUser} 
                    initialFilters={effectiveFilters} 
                    showArchived={showArchived} 
                />
            )}
        </div>

        <QualityPlanModal 
            isOpen={isPlanModalOpen}
            onClose={() => setIsPlanModalOpen(false)}
            onSave={save}
            onDelete={remove}
            initialData={editingPlan}
            currentUser={currentUser}
        />

        <DFMEAModal 
            isOpen={isDFMEAModalOpen} 
            onClose={() => setIsDFMEAModalOpen(false)} 
            onSave={saveDFMEA} 
            onDelete={() => {}}
            initialData={prefilledDFMEA as any} 
            currentUser={currentUser} 
        />
    </div>
  );
};
