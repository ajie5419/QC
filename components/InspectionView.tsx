
import { getTableColumnsByCategory } from '../config/inspectionTableConfig';
import { TableRenderer } from './common/TableRenderer';
import React, { useState, useMemo } from 'react';
import * as ReactRouterDOM from 'react-router-dom';
import { InspectionRecord, ProcessCategory, PaginatedResult } from '../types';
import { dbService } from '../services/db';
import { InspectionModal } from './InspectionModal';
import { InspectionDashboard } from './InspectionDashboard';
import { Plus, Factory, Truck, Ship, Loader2, CheckCircle2, XCircle, HelpCircle, User as UserIcon } from 'lucide-react';
import { Pagination } from './Pagination';
import { TableContainer, Table, Thead, Tbody, Tr, Th, Td, TableEmpty, FilterableTh } from './common/Table';
import { StatusBadge } from './common/StatusBadge';
import { PageToolbar } from './common/PageLayout';
import { Button } from './common/Button';
import { useLanguage } from '../contexts/LanguageContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { safeDate } from '../utils/dateUtils';
import { useApp } from '../contexts/AppContext';
import { useTableManager } from '../hooks/useTableManager';
import { useStandardCRUD } from '../hooks/useStandardCRUD';
import { usePermission } from '../hooks/usePermission';
import { PERMISSIONS } from '../constants/permissions';

const { useOutletContext, useLocation } = ReactRouterDOM;

export const InspectionView: React.FC = () => {
  const { t } = useLanguage();
  const { currentUser } = useApp();
  const { currentYear } = useOutletContext<{ currentYear: number }>();
  const queryClient = useQueryClient();
  const location = useLocation();

  // Merge navigation state filters
  const effectiveFilters = useMemo(() => {
      const stateFilters = location.state?.filters || {};
      if (!stateFilters.category) {
          if (stateFilters.docStatus) {
              return { category: 'Incoming', ...stateFilters };
          } else {
              return { category: 'Manufacturing', ...stateFilters };
          }
      }
      return stateFilters;
  }, [location.state]);

  const tableState = useTableManager(20, effectiveFilters);
  const [viewMode, setViewMode] = useState<'list' | 'dashboard'>('list');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<InspectionRecord | null>(null);
  
  const canEdit = usePermission(PERMISSIONS.INSPECTION);

  const hasActiveFilters = useMemo(() => {
    const filters = { ...tableState.filters };
    delete filters.category;
    return Object.keys(filters).length > 0 || !!tableState.searchQuery;
  }, [tableState.filters, tableState.searchQuery]);

  const { data: recordsData, save, remove, isLoading } = useStandardCRUD<InspectionRecord, PaginatedResult<InspectionRecord>>({
      queryKey: ['inspections', currentYear, tableState.page, tableState.searchQuery, tableState.filters, tableState.sort],
      fetcher: () => dbService.getPaginatedInspections({
          page: tableState.page,
          pageSize: tableState.pageSize,
          query: tableState.searchQuery,
          ...tableState.filters,
          year: currentYear,
          sortBy: tableState.sort?.key,
          sortOrder: tableState.sort?.order
      }),
      saver: dbService.saveInspectionRecord.bind(dbService),
      deleter: dbService.deleteInspectionRecord.bind(dbService),
      onSuccess: () => {
          setIsModalOpen(false);
          queryClient.invalidateQueries({ queryKey: ['inspectionsAll'] });
      },
      invalidateKeys: [['inspectionsAll']]
  });

  const { data: allRecords = [] } = useQuery({
      queryKey: ['inspectionsAll', currentYear],
      queryFn: () => dbService.getInspectionsByYear(currentYear)
  });

  const getResultIcon = (result: string) => {
      switch(result) {
          case 'Pass': return <CheckCircle2 className="w-4 h-4 text-green-500" />;
          case 'Fail': return <XCircle className="w-4 h-4 text-red-500" />;
          default: return <HelpCircle className="w-4 h-4 text-amber-500" />;
      }
  };

  const records = recordsData?.data || [];
  const totalRecords = recordsData?.total || 0;

  const tabTypes = [
      { id: 'Manufacturing' as const, icon: Factory, label: t('inspection.manufacturing'), color: 'text-blue-700' },
      { id: 'Incoming' as const, icon: Truck, label: t('inspection.incoming'), color: 'text-orange-700' },
      { id: 'Shipping' as const, icon: Ship, label: t('inspection.shipping'), color: 'text-indigo-700' }
  ];

  return (
    <div className="flex flex-col h-full bg-white relative">
      <PageToolbar
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          searchQuery={viewMode === 'list' ? tableState.searchQuery : ''}
          onSearchChange={tableState.setSearch}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={tableState.reset}
          extraLeft={
              viewMode === 'list' && (
                 <div className="flex bg-gray-100 p-1 rounded-lg border border-gray-200 shadow-inner">
                     {tabTypes.map(tab => (
                         <button 
                            key={tab.id} 
                            onClick={() => tableState.setFilter('category', tab.id)} 
                            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-black rounded-md transition-all ${tableState.filters.category === tab.id ? `bg-white shadow-sm ${tab.color}` : 'text-gray-400 hover:text-gray-600'}`}
                         >
                             <tab.icon className="w-3.5 h-3.5"/> {tab.label}
                         </button>
                     ))}
                 </div>
              )
          }
          actions={
              <Button 
                  variant="primary"
                  size="sm"
                  icon={Plus}
                  onClick={() => {
                      setEditingRecord(null); 
                      setIsModalOpen(true);
                  }} 
                  disabled={!canEdit}
              >
                  {t('inspection.newEntry')}
              </Button>
          }
      />

      <div className="flex-1 flex flex-col h-full overflow-hidden bg-white relative">
          {isLoading && viewMode === 'list' && <div className="absolute inset-0 flex items-center justify-center bg-white/50 z-20 backdrop-blur-sm"><Loader2 className="w-8 h-8 text-teal-600 animate-spin"/></div>}
          
          {viewMode === 'dashboard' ? (
              <div className="flex-1 overflow-y-auto"><InspectionDashboard records={allRecords} /></div>
          ) : (
              <>
              <div className="flex-1 overflow-auto p-4 scrollbar-thin">
                  <TableContainer>
                      <Table className="min-w-full">
                          <Thead>
                              <tr>
                                  <Th className="w-10 text-center sticky left-0 bg-slate-100 z-30">#</Th>
                                  <FilterableTh label={t('table.date')} field="date" className="w-24 text-center" currentFilter={tableState.filters.date} onFilter={(v) => tableState.setFilter('date', v)} />
                                  <FilterableTh label={t('table.result')} field="result" className="w-20 text-center" currentFilter={tableState.filters.result} onFilter={(v) => tableState.setFilter('result', v)} options={[{label:'Pass', value:'Pass'}, {label:'Fail', value:'Fail'}, {label:'Cond.', value:'Conditional'}]} />
                                  <FilterableTh label={t('table.order')} field="orderNumber" className="w-32 text-center" currentFilter={tableState.filters.orderNumber} onFilter={(v) => tableState.setFilter('orderNumber', v)} />
                                  {/* Removed Serial Column */}
                                  
                                  {tableState.filters.category === 'Manufacturing' && (
                                      <>
                                          <FilterableTh label={t('table.process')} field="processName" className="w-24 text-center" currentFilter={tableState.filters.processName} onFilter={(v) => tableState.setFilter('processName', v)} />
                                          <Th className="w-32">{t('form.firstLevelPart')}</Th>
                                          <Th className="min-w-[150px] w-auto">{t('table.part')}</Th>
                                          <Th className="w-16 text-center">{t('table.qty')}</Th>
                                          <FilterableTh label={t('table.team')} field="team" className="w-24 text-center" currentFilter={tableState.filters.team} onFilter={(v) => tableState.setFilter('team', v)} />
                                          <Th className="w-24 text-center">{t('table.qualityRec')}</Th>
                                      </>
                                  )}
                                  
                                  {tableState.filters.category === 'Incoming' && (
                                      <>
                                          <FilterableTh label={t('table.type')} field="incomingType" className="w-24 text-center" currentFilter={tableState.filters.incomingType} onFilter={(v) => tableState.setFilter('incomingType', v)} />
                                          <FilterableTh label={t('table.supplier')} field="supplierName" className="w-32 text-center" currentFilter={tableState.filters.supplierName} onFilter={(v) => tableState.setFilter('supplierName', v)} />
                                          <Th className="min-w-[180px] w-auto">{t('form.product')}</Th>
                                          <Th className="w-16 text-center">{t('table.qty')}</Th>
                                          <FilterableTh label={t('table.docs')} field="docStatus" className="w-24 text-center" currentFilter={tableState.filters.docStatus} onFilter={(v) => tableState.setFilter('docStatus', v)} />
                                      </>
                                  )}
                                  
                                  {tableState.filters.category === 'Shipping' && (
                                      <>
                                          <FilterableTh label={t('table.project')} field="projectName" className="min-w-[180px] w-auto text-center" currentFilter={tableState.filters.projectName} onFilter={(v) => tableState.setFilter('projectName', v)} />
                                          <Th className="w-16 text-center">{t('table.qty')}</Th>
                                          <Th className="w-32">{t('table.docs')}</Th>
                                          <Th className="w-32">{t('table.packing')}</Th>
                                      </>
                                  )}
                                  
                                  <FilterableTh label={t('table.inspector')} field="inspector" className="w-24 text-center" currentFilter={tableState.filters.inspector} onFilter={(v) => tableState.setFilter('inspector', v)} />
                                  <Th className="w-40">{t('form.remarks')}</Th>
                              </tr>
                          </Thead>
                          <Tbody>
                              {records.length === 0 ? <TableEmpty colSpan={12}/> : records.map((r, index) => {
                                  const visualIndex = (tableState.page - 1) * tableState.pageSize + index + 1;
                                  return (
                                      <Tr key={r.id} onClick={() => {setEditingRecord(r); setIsModalOpen(true);}} className={r.result === 'Fail' ? 'bg-red-50/40 hover:bg-red-50/60 transition-colors' : ''}>
                                          <Td className="text-center font-bold text-slate-400 sticky left-0 bg-white group-hover:bg-blue-50 z-10">{visualIndex}</Td>
                                          <Td className="text-center font-mono text-slate-500 text-[11px]">{safeDate(r.date)}</Td>
                                          <Td className="text-center p-0">
                                              <div className="flex justify-center" title={t(`inspection.${r.result.toLowerCase()}`)}>
                                                  {getResultIcon(r.result)}
                                              </div>
                                          </Td>
                                          <Td className="font-mono text-[11px] font-bold text-slate-600 text-center">{r.orderNumber}</Td>
                                          {/* Removed Serial Cell */}
                                          
                                          {tableState.filters.category === 'Manufacturing' && (
                                              <>
                                                  <Td className="text-center"><span className="px-2 py-0.5 rounded border border-blue-100 bg-blue-50 text-[10px] font-bold text-blue-700">{r.processName}</span></Td>
                                                  <Td className="font-medium text-slate-800 text-xs !whitespace-normal break-words max-w-[120px]">
                                                      <div className="line-clamp-2" title={r.firstLevelPartName || '-'}>{r.firstLevelPartName || '-'}</div>
                                                  </Td>
                                                  <Td className="text-slate-600 font-medium text-xs !whitespace-normal break-words max-w-[150px]">
                                                      <div className="line-clamp-2" title={r.partName || '-'}>{r.partName || '-'}</div>
                                                  </Td>
                                                  <Td className="text-center font-black text-xs">{r.quantity}</Td>
                                                  <Td className="text-[10px] text-slate-500 font-bold text-center">{r.team}</Td>
                                                  <Td className="text-center">
                                                      {r.qualityRecordFilled ? 
                                                          <CheckCircle2 className="w-4 h-4 text-teal-600 mx-auto"/> : 
                                                          <span className="text-[10px] text-red-400">-</span>
                                                      }
                                                  </Td>
                                              </>
                                          )}
                                          
                                          {tableState.filters.category === 'Incoming' && (
                                              <>
                                                  <Td className="text-[10px] text-slate-500 font-medium text-center">{r.incomingType || '-'}</Td>
                                                  <Td className="font-bold text-orange-700 max-w-[120px] !whitespace-normal break-words text-center text-xs">
                                                      <div className="line-clamp-2" title={r.supplierName}>{r.supplierName}</div>
                                                  </Td>
                                                  <Td className="text-slate-600 font-medium text-xs max-w-[200px] !whitespace-normal break-words">
                                                      <div className="line-clamp-2" title={r.itemName}>{r.itemName}</div>
                                                  </Td>
                                                  <Td className="text-center font-black text-xs">{r.quantity}</Td>
                                                  <Td className="text-center"><StatusBadge status={r.docStatus} size="xs"/></Td>
                                              </>
                                          )}
                                          
                                          {tableState.filters.category === 'Shipping' && (
                                              <>
                                                  <Td className="font-bold text-indigo-700 max-w-[180px] !whitespace-normal break-words text-xs text-center">
                                                      <div className="line-clamp-2" title={r.projectName}>{r.projectName}</div>
                                                  </Td>
                                                  <Td className="text-center font-black text-xs">{r.quantity}</Td>
                                                  <Td className="text-[10px] text-slate-500 max-w-[200px] italic font-medium !whitespace-normal break-words">
                                                      <div className="line-clamp-2" title={r.shippingDocs}>{r.shippingDocs}</div>
                                                  </Td>
                                                  <Td className="text-[10px] text-slate-500 max-w-[150px] !whitespace-normal break-words">
                                                      <div className="line-clamp-2" title={r.packingList}>{r.packingList}</div>
                                                  </Td>
                                              </>
                                          )}
                                          
                                          <Td className="text-slate-700 font-bold flex items-center justify-center gap-2 text-xs">
                                              <UserIcon className="w-3 h-3 text-slate-400"/> 
                                              {r.inspector}
                                          </Td>
                                          <Td className="text-slate-400 italic text-[10px] !whitespace-normal break-words max-w-[150px]">
                                              <div className="line-clamp-2" title={r.remarks}>{r.remarks}</div>
                                          </Td>
                                      </Tr>
                                  );
                              })}
                          </Tbody>
                      </Table>
                  </TableContainer>
              </div>
              <Pagination currentPage={tableState.page} totalItems={totalRecords} itemsPerPage={tableState.pageSize} onPageChange={tableState.setPage}/>
              </>
          )}
      </div>

      <InspectionModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onSave={save} 
        onDelete={remove} 
        initialData={editingRecord} 
        defaultCategory={tableState.filters.category as ProcessCategory} 
        currentUser={currentUser} 
      />
    </div>
  );
};
