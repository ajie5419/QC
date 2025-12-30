
import React, { useState, useMemo } from 'react';
import * as ReactRouterDOM from 'react-router-dom';
import { AfterSalesRecord, PaginatedResult } from '../types';
import { dbService } from '../services/db';
import { AfterSalesDashboard } from './AfterSalesDashboard';
import { AfterSalesModal } from './AfterSalesModal';
import { Plus, Zap, Loader2, List, LayoutGrid } from 'lucide-react';
import { useToast } from './Toast';
import { Pagination } from './Pagination';
import { StatusBadge } from './common/StatusBadge';
import { Thumbnail } from './common/Thumbnail';
import { TableContainer, Table, Thead, Tbody, Tr, Th, Td, TableEmpty, FilterableTh } from './common/Table';
import { PageToolbar } from './common/PageLayout';
import { Button } from './common/Button';
import { generateAfterSalesTestData } from '../utils/demoData';
import { useLanguage } from '../contexts/LanguageContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { safeDate } from '../utils/dateUtils';
import { formatCurrency } from '../utils/format';
import { useApp } from '../contexts/AppContext';
import { useTableManager } from '../hooks/useTableManager';
import { useStandardCRUD } from '../hooks/useStandardCRUD';
import { usePermission } from '../hooks/usePermission';
import { PERMISSIONS } from '../constants/permissions';

const { useOutletContext, useLocation } = ReactRouterDOM;

export const AfterSalesView: React.FC<{ onDataChange?: () => void; initialFilters?: { status?: string } }> = ({ onDataChange, initialFilters }) => {
  const { t } = useLanguage();
  const { currentUser } = useApp();
  const { currentYear } = useOutletContext<{ currentYear: number }>(); 
  const toast = useToast();
  const queryClient = useQueryClient();
  const location = useLocation();

  // Merge filters from props and navigation state
  const effectiveFilters = useMemo(() => {
      const stateFilters = location.state?.filters || {};
      return { ...initialFilters, ...stateFilters };
  }, [initialFilters, location.state]);
  
  // Use effective filters
  const tableState = useTableManager(20, effectiveFilters.status ? { claimStatus: effectiveFilters.status } : {});
  const [viewMode, setViewMode] = useState<'list' | 'dashboard'>('list');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AfterSalesRecord | null>(null);

  const canEdit = usePermission(PERMISSIONS.AFTERSALES);

  const hasActiveFilters = useMemo(() => {
    return Object.keys(tableState.filters).length > 0 || !!tableState.searchQuery;
  }, [tableState.filters, tableState.searchQuery]);

  const { data: recordsData, saveAsync, remove, isLoading } = useStandardCRUD<AfterSalesRecord, PaginatedResult<AfterSalesRecord>>({
      queryKey: ['afterSales', currentYear, tableState.page, tableState.searchQuery, tableState.filters, tableState.sort],
      fetcher: () => dbService.getPaginatedAfterSales({
          page: tableState.page,
          pageSize: tableState.pageSize,
          query: tableState.searchQuery,
          ...tableState.filters,
          sortBy: tableState.sort?.key,
          sortOrder: tableState.sort?.order,
          year: currentYear
      }),
      saver: dbService.saveAfterSalesRecord.bind(dbService),
      deleter: dbService.deleteAfterSalesRecord.bind(dbService),
      onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ['afterSalesAll'] });
          setIsModalOpen(false);
          setEditingRecord(null);
          if (onDataChange) onDataChange();
      },
      invalidateKeys: [['afterSalesAll']]
  });

  const { data: allRecords = [] } = useQuery({
      queryKey: ['afterSalesAll', currentYear], 
      queryFn: () => dbService.getAllAfterSalesRecords() 
  });

  const handleGenerateTestData = async () => {
      await generateAfterSalesTestData(currentYear); 
      queryClient.invalidateQueries({ queryKey: ['afterSales'] }); 
      toast.success(t('msg.testDataGenerated')); 
  };

  return (
    <div className="flex flex-col h-full bg-slate-50/50 relative">
      <PageToolbar
          viewMode={viewMode as any}
          extraLeft={
              <div className="flex bg-gray-100 p-1 rounded-lg border border-gray-200">
                  <button onClick={() => setViewMode('dashboard')} className={`p-1.5 rounded transition-all ${viewMode === 'dashboard' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400'}`} title={t('loss.dashboard')}>
                      <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button onClick={() => setViewMode('list')} className={`p-1.5 rounded transition-all ${viewMode === 'list' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400'}`} title={t('nav.aftersales')}>
                      <List className="w-4 h-4" />
                  </button>
              </div>
          }
          searchQuery={viewMode === 'list' ? tableState.searchQuery : ''}
          onSearchChange={tableState.setSearch}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={tableState.reset}
          actions={
              <>
                  {canEdit && <Button variant="ghost" size="sm" icon={Zap} onClick={handleGenerateTestData} className="text-amber-600 bg-amber-50" />}
                  <Button variant="primary" size="sm" icon={Plus} onClick={() => { setEditingRecord(null); setIsModalOpen(true); }}>{t('action.newIssue')}</Button>
              </>
          }
      />

      <div className="flex-1 flex flex-col h-full overflow-hidden relative">
         {isLoading && viewMode === 'list' && <div className="absolute inset-0 bg-white/60 z-20 flex items-center justify-center"><Loader2 className="w-8 h-8 text-blue-500 animate-spin"/></div>}
         
         {viewMode === 'dashboard' ? (
             <div className="flex-1 overflow-y-auto"><AfterSalesDashboard records={allRecords.filter(r => new Date(r.occurDate||r.createdAt).getFullYear() === currentYear)} /></div>
         ) : (
             <>
             <div className="flex-1 overflow-auto table-container p-4 scrollbar-thin">
                 <TableContainer>
                     {/* Removed fixed wide width to allow better fitting */}
                     <Table className="min-w-full">
                        <Thead>
                            <tr>
                                <Th className="w-10 text-center sticky left-0 bg-slate-100 z-30">#</Th>
                                <FilterableTh label={t('form.orderNo')} field="orderNumber" className="w-28 text-center" currentFilter={tableState.filters.orderNumber} onFilter={(v) => tableState.setFilter('orderNumber', v)} />
                                <FilterableTh label={t('form.projectName')} field="projectName" className="w-32 text-center" currentFilter={tableState.filters.projectName} onFilter={(v) => tableState.setFilter('projectName', v)} />
                                <Th className="w-24 text-center">{t('form.productType')}</Th>
                                <Th className="w-24 text-center">{t('form.shipDate')}</Th>
                                <Th className="w-20 text-center">{t('form.warranty')}</Th>
                                {/* Wider Issue Description */}
                                <Th className="min-w-[200px] w-auto">{t('form.issue')}</Th>
                                <Th className="w-20 text-center">{t('form.failureType')}</Th>
                                <Th className="w-20 text-center">{t('form.failureCause')}</Th>
                                <Th className="w-16 text-center">{t('table.photo')}</Th>
                                <Th className="w-12 text-center">{t('form.qty')}</Th>
                                <FilterableTh label={t('form.occurDate')} field="occurDate" className="w-24 text-center" currentFilter={tableState.filters.occurDate} onFilter={(v) => tableState.setFilter('occurDate', v)} />
                                <Th className="w-24 text-center">{t('form.feedbackDept')}</Th>
                                {/* Removed Serial Column */}
                                <Th className="w-40">{t('form.solution')}</Th>
                                <Th className="w-40">{t('form.finalSolution')}</Th>
                                <FilterableTh label={t('form.respDept')} field="respDept" className="w-24 text-center" currentFilter={tableState.filters.respDept} onFilter={(v) => tableState.setFilter('respDept', v)} />
                                <Th className="w-24 text-center">{t('form.qualityLoss')}</Th>
                                <Th className="w-24 text-center">{t('form.claimAmount')}</Th>
                                <FilterableTh label={t('form.claimStatus')} field="claimStatus" className="w-24 text-center" currentFilter={tableState.filters.claimStatus} onFilter={(v) => tableState.setFilter('claimStatus', v)} options={[{label: t('status.open'), value: 'Open'}, {label: t('status.closed'), value: 'Closed'}]} />
                                <FilterableTh label={t('form.supplierBrand')} field="supplierBrand" className="w-24 text-center" currentFilter={tableState.filters.supplierBrand} onFilter={(v) => tableState.setFilter('supplierBrand', v)} />
                                <Th className="w-32">{t('form.remarks')}</Th>
                            </tr>
                        </Thead>
                        <Tbody>
                            {recordsData?.data.length === 0 ? <TableEmpty colSpan={21} /> : recordsData?.data.map((r, index) => {
                                const visualIndex = (tableState.page - 1) * tableState.pageSize + index + 1;
                                return (
                                    <Tr key={r.id} onClick={() => {setEditingRecord(r); setIsModalOpen(true);}}>
                                        <Td className="text-center font-bold text-slate-400 sticky left-0 bg-white group-hover:bg-blue-50 z-10">{visualIndex}</Td>
                                        <Td className="text-center font-medium text-[11px]">{r.orderNumber}</Td>
                                        <Td className="text-center text-[11px] truncate max-w-[120px]" title={r.projectName}>{r.projectName}</Td>
                                        <Td className="text-center text-[11px] truncate max-w-[100px]">{r.productType}</Td>
                                        <Td className="text-center font-mono text-[10px]">{safeDate(r.shipDate)}</Td>
                                        <Td className="text-center text-[10px]">{r.warrantyStatus}</Td>
                                        <Td className="text-xs !whitespace-normal break-words leading-tight max-w-[300px]">
                                            <div className="line-clamp-2" title={r.issueDescription}>{r.issueDescription}</div>
                                        </Td>
                                        <Td className="text-center text-[10px] text-slate-600">{r.failureType || '-'}</Td>
                                        <Td className="text-center text-[10px] text-slate-600">{r.failureCause || '-'}</Td>
                                        <Td className="text-center p-1"><Thumbnail src={r.photos?.[0]} count={r.photos?.length || 0} /></Td>
                                        <Td className="text-center font-bold text-xs">{r.quantity}</Td>
                                        <Td className="text-center font-mono text-[10px]">{safeDate(r.occurDate)}</Td>
                                        <Td className="text-center text-[10px]">{r.feedbackDept}</Td>
                                        {/* Removed Serial Cell */}
                                        <Td className="text-xs !whitespace-normal break-words max-w-[150px]">
                                            <div className="line-clamp-2" title={r.solution}>{r.solution}</div>
                                        </Td>
                                        <Td className="text-xs !whitespace-normal break-words max-w-[150px]">
                                            <div className="line-clamp-2" title={r.actualSolution}>{r.actualSolution}</div>
                                        </Td>
                                        <Td className="text-center text-[10px]">{r.respDept}</Td>
                                        <Td className="text-center text-blue-600 font-mono text-[11px]">{formatCurrency(r.qualityLoss)}</Td>
                                        <Td className="text-center text-orange-600 font-mono text-[11px]">{formatCurrency(r.actualClaim)}</Td>
                                        <Td className="text-center"><StatusBadge status={r.claimStatus} size="xs"/></Td>
                                        <Td className="text-center text-[10px]">{r.supplierBrand}</Td>
                                        <Td className="text-slate-400 italic text-[10px] !whitespace-normal break-words max-w-[120px]">
                                            <div className="line-clamp-1" title={r.remarks}>{r.remarks}</div>
                                        </Td>
                                    </Tr>
                                );
                            })}
                        </Tbody>
                     </Table>
                 </TableContainer>
             </div>
             <div className="bg-white border-t border-gray-100">
                <Pagination currentPage={tableState.page} totalItems={recordsData?.total || 0} itemsPerPage={tableState.pageSize} onPageChange={tableState.setPage} />
             </div>
             </>
         )}
      </div>
      <AfterSalesModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onSave={saveAsync} onDelete={remove} initialData={editingRecord} currentUser={currentUser} />
    </div>
  );
};
