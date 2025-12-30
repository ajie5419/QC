
import React, { useState, useEffect, useMemo } from 'react';
import * as ReactRouterDOM from 'react-router-dom';
import { DFMEARecord, User, PaginatedResult } from '../types';
import { dbService } from '../services/db';
import { DFMEAModal } from './DFMEAModal';
import { Plus, Zap, ArrowRight, XCircle, AlertTriangle, CheckCircle, BrainCircuit, Loader2, Target, BarChart3, Archive } from 'lucide-react';
import { useToast } from './Toast';
import { Pagination } from './Pagination';
import { StatusBadge } from './common/StatusBadge';
import { TableContainer, Table, Thead, Tbody, Tr, Th, Td, TableEmpty } from './common/Table';
import { PageToolbar } from './common/PageLayout';
import { Button } from './common/Button';
import { generateDFMEATestData } from '../utils/demoData';
import { useLanguage } from '../contexts/LanguageContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTableManager } from '../hooks/useTableManager';
import { useStandardCRUD } from '../hooks/useStandardCRUD';
import { usePermission } from '../hooks/usePermission';
import { PERMISSIONS } from '../constants/permissions';

const { useOutletContext } = ReactRouterDOM;

interface DFMEAViewProps {
  currentUser: User | null;
  onDataChange?: () => void;
  initialFilters?: { status?: string; highRisk?: boolean; timestamp: number };
  showArchived?: boolean; // New Prop
}

export const DFMEAView: React.FC<DFMEAViewProps> = ({ currentUser, onDataChange, initialFilters, showArchived = false }) => {
  const { t } = useLanguage();
  const { currentYear } = useOutletContext<{ currentYear: number }>();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<'projects' | 'list'>('projects');
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  
  // URL 同步的 TableManager
  const tableState = useTableManager(20, { status: 'All', highRisk: false });
  const [showFilters, setShowFilters] = useState(false);

  // 计算是否有活动筛选
  const hasActiveFilters = useMemo(() => {
    const filters = { ...tableState.filters };
    return filters.status !== 'All' || String(filters.highRisk) === 'true' || !!tableState.searchQuery || !!selectedProject;
  }, [tableState.filters, tableState.searchQuery, selectedProject]);

  // Modal 状态
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<DFMEARecord | null>(null);

  const canEdit = usePermission(PERMISSIONS.PLANNING);

  // 分页数据获取
  const { data: recordsData, save, remove, isLoading } = useStandardCRUD<DFMEARecord, PaginatedResult<DFMEARecord>>({
      queryKey: ['dfmea', tableState.page, tableState.searchQuery, tableState.filters, selectedProject, currentYear, showArchived],
      fetcher: async () => {
          // Wrap fetcher to handle client-side filtering for 'Archived' status based on showArchived prop if API doesn't support it directly
          // Assuming dbService supports basic filtering, we might need to filter `Archived` out manually if `status='All'`
          const result = await dbService.getPaginatedDFMEA({
              page: tableState.page,
              pageSize: tableState.pageSize,
              query: tableState.searchQuery,
              status: tableState.filters.status,
              project: selectedProject === '' ? undefined : (selectedProject || undefined), 
              highRisk: String(tableState.filters.highRisk) === 'true', 
              year: currentYear
          });
          
          // Client-side Archive filtering for List Mode (if backend doesn't fully handle 'Archived' logic yet)
          // Ideally, 'status=All' should NOT return 'Archived' unless we specifically ask for it.
          // Since we are modifying the UI logic:
          // If showArchived is TRUE: we want ONLY archived items (or include them).
          // Let's assume the backend 'All' returns everything. We filter here.
          
          if (showArchived) {
              result.data = result.data.filter(r => r.status === 'Archived');
          } else {
              result.data = result.data.filter(r => r.status !== 'Archived');
          }
          // Adjust total count roughly (accurate total would require backend support)
          result.total = result.data.length; 
          return result;
      },
      saver: dbService.saveDFMEARecord.bind(dbService),
      deleter: dbService.deleteDFMEARecord.bind(dbService),
      onSuccess: () => {
          setIsModalOpen(false);
          queryClient.invalidateQueries({ queryKey: ['dfmeaAll'] }); 
          if (onDataChange) onDataChange();
      },
      invalidateKeys: [['dfmeaAll']]
  });

  // 全部数据获取（用于看板聚合统计）
  const { data: allRecords = [], isLoading: isAllLoading } = useQuery({
      queryKey: ['dfmeaAll', showArchived],
      queryFn: async () => {
          const all = await dbService.getAllDFMEARecords();
          // Filter out Archived for the dashboard unless showing archived
          if (showArchived) return all.filter(r => r.status === 'Archived');
          return all.filter(r => r.status !== 'Archived');
      }
  });

  const nextSerial = allRecords.length > 0 ? Math.max(...allRecords.map(r => r.serialNumber || 0)) + 1 : 1;

  // 处理深度链接逻辑
  useEffect(() => {
      if (initialFilters) {
          if (initialFilters.status) tableState.setFilter('status', initialFilters.status);
          if (initialFilters.highRisk) tableState.setFilter('highRisk', true);
          setViewMode('list');
          setShowFilters(true);
      }
  }, [initialFilters]);

  const handleGenerate = async () => {
      if (!canEdit) return;
      toast.info(t('msg.generating'));
      await generateDFMEATestData(currentYear);
      queryClient.invalidateQueries({ queryKey: ['dfmea'] });
      queryClient.invalidateQueries({ queryKey: ['dfmeaAll'] });
      toast.success(t('msg.testDataGenerated'));
  };

  const handleViewModeChange = (mode: string) => {
      // Fix: PageToolbar sends 'dashboard' for grid view, map it to 'projects'
      if (mode === 'dashboard' || mode === 'projects') {
          setViewMode('projects');
          setSelectedProject(null); // Clear project selection when going back to board
      } else {
          setViewMode('list');
          // Fix: Explicitly clicking "List" on toolbar should show master list (clear project filter)
          setSelectedProject(null); 
      }
  };

  const renderProjectDashboard = () => {
      if (isAllLoading) return <div className="h-64 flex items-center justify-center"><Loader2 className="w-8 h-8 text-indigo-500 animate-spin"/></div>;

      const filtered = allRecords.filter(r => {
          const year = new Date(r.createdAt || Date.now()).getFullYear();
          return year === currentYear;
      });

      // Use a special key for empty projects to allow selection
      const map: Record<string, { count: number; maxRPN: number; open: number; closed: number; label: string }> = {};
      
      filtered.forEach(r => {
          const rawProject = r.project || '';
          const key = rawProject === '' ? '___NULL___' : rawProject;
          const label = rawProject === '' ? t('common.unknownProject') : rawProject;

          if (!map[key]) map[key] = { count: 0, maxRPN: 0, open: 0, closed: 0, label };
          map[key].count++;
          if (r.rpn > map[key].maxRPN) map[key].maxRPN = r.rpn;
          if (r.status === 'Open') map[key].open++; else map[key].closed++;
      });
      const stats = Object.entries(map).sort((a, b) => b[1].maxRPN - a[1].maxRPN);

      return (
        <div className="overflow-y-auto p-6 scrollbar-thin h-full bg-slate-50/30">
            {showArchived && (
                <div className="mb-4 p-3 bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-500 flex items-center gap-2">
                    <Archive className="w-4 h-4"/> {t('planning.archivedTitle')} - DFMEA
                </div>
            )}
            
            {stats.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-96 text-slate-400 bg-white rounded-3xl border-2 border-dashed border-slate-100">
                    <div className="p-6 bg-slate-50 rounded-full mb-4">
                        <BrainCircuit className="w-12 h-12 opacity-20"/>
                    </div>
                    <p className="font-bold">{t('dfmea.noProjects')}</p>
                    <p className="text-xs mt-1">点击右上角“新建”或“生成测试数据”开始</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-in fade-in zoom-in-95 duration-300">
                    {stats.map(([key, stat]) => (
                        <div key={key} onClick={() => { setSelectedProject(key === '___NULL___' ? '' : key); setViewMode('list'); }} className={`bg-white rounded-2xl border shadow-sm hover:shadow-xl transition-all cursor-pointer p-6 flex flex-col h-full group relative overflow-hidden ${showArchived ? 'border-slate-200 opacity-80' : 'border-slate-200 hover:border-indigo-200'}`}>
                            <div className={`absolute top-0 right-0 w-24 h-24 rounded-bl-full opacity-5 ${stat.maxRPN >= 100 ? 'bg-red-500' : 'bg-indigo-500'}`}></div>
                            <div className="flex justify-between items-start mb-4 relative">
                                <h3 className="text-lg font-black text-slate-800 line-clamp-2 group-hover:text-indigo-600 transition-colors pr-4" title={stat.label}>{stat.label}</h3>
                                <Target className="w-4 h-4 text-slate-200 group-hover:text-indigo-400 shrink-0" />
                            </div>
                            
                            <div className="flex items-center gap-3 mb-6">
                                <div className={`px-3 py-1 rounded-full text-xs font-black shadow-sm ${stat.maxRPN >= 100 ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>
                                    {t('dfmea.rpnMax')}: {stat.maxRPN}
                                </div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{stat.count} {t('dfmea.itemsCount')}</span>
                            </div>

                            <div className="flex gap-4 text-xs font-bold mt-auto pt-4 border-t border-slate-50">
                                <div className="flex items-center gap-1 text-amber-600"><AlertTriangle className="w-3.5 h-3.5" /> {stat.open} {t('status.open')}</div>
                                <div className="flex items-center gap-1 text-green-600"><CheckCircle className="w-3.5 h-3.5" /> {stat.closed} {t('status.closed')}</div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
      );
  };

  const records = recordsData?.data || [];
  const totalRecords = recordsData?.total || 0;

  return (
    <div className="flex flex-col h-full bg-white relative">
        <PageToolbar
            viewMode={viewMode}
            onViewModeChange={handleViewModeChange}
            searchQuery={viewMode === 'list' ? tableState.searchQuery : ''}
            onSearchChange={tableState.setSearch}
            showFilters={showFilters}
            onToggleFilters={() => setShowFilters(!showFilters)}
            hasActiveFilters={hasActiveFilters}
            onResetFilters={() => { tableState.reset(); setSelectedProject(null); setViewMode('projects'); }}
            extraLeft={selectedProject !== null && viewMode === 'list' ? (
                <div className="flex items-center gap-2 px-3 py-1 bg-indigo-50 text-indigo-700 rounded-lg border border-indigo-100 animate-in slide-in-from-left-2">
                    <BarChart3 className="w-4 h-4" />
                    <span className="text-xs font-black truncate max-w-[150px]">{selectedProject === '' ? t('common.unknownProject') : selectedProject}</span>
                    <button onClick={() => { setSelectedProject(null); setViewMode('projects'); }} className="ml-1 hover:text-indigo-900"><XCircle className="w-3.5 h-3.5" /></button>
                </div>
            ) : null}
            actions={
                <div className="flex items-center gap-2">
                    {canEdit && !showArchived && (
                        <Button variant="ghost" size="sm" icon={Zap} onClick={handleGenerate} className="text-amber-600 bg-amber-50 hover:bg-amber-100 hidden md:flex">
                            {t('action.genTestData')}
                        </Button>
                    )}
                    {canEdit && !showArchived && (
                        <Button variant="primary" size="sm" icon={Plus} onClick={() => { setEditingRecord(null); setIsModalOpen(true); }} className="bg-indigo-600 border-indigo-600 hover:bg-indigo-700">
                            {t('modal.dfmeaNew')}
                        </Button>
                    )}
                </div>
            }
            filterContent={
                <div className="px-6 py-4 flex flex-wrap gap-6 items-center">
                    <div className="flex items-center gap-3">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest">{t('common.status')}</label>
                        <select value={tableState.filters.status} onChange={e => tableState.setFilter('status', e.target.value)} className="text-xs border border-slate-200 rounded-lg px-3 py-1.5 bg-white outline-none focus:ring-2 focus:ring-indigo-500/20">
                            <option value="All">{t('status.all')}</option>
                            <option value="Open">{t('status.open')}</option>
                            <option value="Closed">{t('status.closed')}</option>
                        </select>
                    </div>
                    <label className="flex items-center gap-2 text-xs font-black text-slate-700 cursor-pointer group">
                        <input type="checkbox" checked={String(tableState.filters.highRisk) === 'true'} onChange={e => tableState.setFilter('highRisk', e.target.checked)} className="w-4 h-4 text-red-600 rounded border-gray-300 focus:ring-red-500"/> 
                        <span className="group-hover:text-red-600 transition-colors">{t('global.highRisk')} (RPN {'>='} 100)</span>
                    </label>
                </div>
            }
        />

        <div className="flex-1 overflow-hidden relative">
            {isLoading && viewMode === 'list' && <div className="absolute inset-0 z-20 bg-white/60 backdrop-blur-[1px] flex items-center justify-center"><Loader2 className="w-8 h-8 text-indigo-500 animate-spin"/></div>}
            
            {viewMode === 'projects' ? renderProjectDashboard() : (
                <div className="flex flex-col h-full">
                    {showArchived && (
                        <div className="px-4 pt-4">
                            <div className="p-3 bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-500 flex items-center gap-2">
                                <Archive className="w-4 h-4"/> {t('planning.archivedTitle')} - DFMEA
                            </div>
                        </div>
                    )}
                    <div className="flex-1 overflow-auto p-4 scrollbar-thin">
                        <TableContainer>
                            <Table className="min-w-[1600px]">
                                <Thead>
                                    <tr>
                                        <Th className="w-16 text-center">{t('table.serial')}</Th>
                                        <Th className="w-40">{t('table.project')}</Th>
                                        <Th className="w-56">{t('form.item')} / {t('form.failureMode')}</Th>
                                        <Th className="w-56">{t('form.effect')}</Th>
                                        <Th className="w-24 text-center">{t('dfmea.factors')}</Th>
                                        <Th className="w-20 text-center">{t('form.rpn')}</Th>
                                        <Th className="w-56">{t('form.recommended')}</Th>
                                        <Th className="w-32 text-center">{t('form.responsibility')}</Th>
                                        <Th className="w-32 text-center">{t('form.targetDate')}</Th>
                                        <Th className="w-24 text-center">{t('table.status')}</Th>
                                    </tr>
                                </Thead>
                                <Tbody>
                                    {records.length === 0 ? <TableEmpty colSpan={10} message={t('dfmea.noRecords')} /> : records.map(r => (
                                        <Tr key={r.id} onClick={() => { setEditingRecord(r); setIsModalOpen(true); }} className={r.rpn >= 100 ? 'bg-red-50/30' : ''}>
                                            <Td className="text-center font-mono text-slate-400">{r.serialNumber}</Td>
                                            <Td className="font-bold text-slate-700 truncate max-w-[180px]" title={r.project}>{r.project || '-'}</Td>
                                            <Td className="whitespace-normal min-w-[200px]">
                                                <div className="font-bold text-slate-800 line-clamp-1">{r.item}</div>
                                                <div className="text-[11px] text-red-600 font-bold mt-1">{r.failureMode}</div>
                                            </Td>
                                            <Td className="whitespace-normal text-slate-500 text-[11px] leading-relaxed italic" title={r.effect}>{r.effect}</Td>
                                            <Td className="text-center font-mono text-[10px] space-x-1">
                                                <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-600" title="Severity">{r.severity}</span>
                                                <span className="text-slate-300">/</span>
                                                <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-600" title="Occurrence">{r.occurrence}</span>
                                                <span className="text-slate-300">/</span>
                                                <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-600" title="Detection">{r.detection}</span>
                                            </Td>
                                            <Td className="text-center">
                                                <span className={`px-3 py-1 rounded-full font-black text-xs shadow-sm border ${
                                                    r.rpn >= 100 ? 'bg-red-100 text-red-700 border-red-200' : 
                                                    r.rpn >= 40 ? 'bg-amber-100 text-amber-700 border-amber-200' : 
                                                    'bg-green-100 text-green-700 border-green-200'
                                                }`}>
                                                    {r.rpn}
                                                </span>
                                            </Td>
                                            <Td className="whitespace-normal text-[11px] text-slate-600 font-medium" title={r.recommendedAction}>{r.recommendedAction || '-'}</Td>
                                            <Td className="text-center text-slate-700 font-bold">{r.responsibility || '-'}</Td>
                                            <Td className="text-center font-mono text-[10px] text-slate-400">{r.targetDate || '-'}</Td>
                                            <Td className="text-center"><StatusBadge status={r.status}/></Td>
                                        </Tr>
                                    ))}
                                </Tbody>
                            </Table>
                        </TableContainer>
                    </div>
                    <div className="border-t border-gray-100 bg-white">
                        <Pagination currentPage={tableState.page} totalItems={totalRecords} itemsPerPage={tableState.pageSize} onPageChange={tableState.setPage}/>
                    </div>
                </div>
            )}
        </div>

        <DFMEAModal 
            isOpen={isModalOpen} 
            onClose={() => setIsModalOpen(false)} 
            onSave={save} 
            onDelete={remove}
            initialData={editingRecord} 
            currentUser={currentUser} 
            nextSerial={nextSerial}
            defaultProject={selectedProject || ''}
        />
    </div>
  );
};
