
import React from 'react';
import { QualityRecord } from '../types';
import { Pagination } from './Pagination';
import { TableContainer, Table, Thead, Tbody, Tr, Th, Td, TableEmpty, FilterableTh } from './common/Table';
import { StatusBadge } from './common/StatusBadge';
import { Thumbnail } from './common/Thumbnail';
import { useLanguage } from '../contexts/LanguageContext';
import { safeDate } from '../utils/dateUtils';
import { formatCurrency } from '../utils/format';

interface QualityTableProps {
  records: QualityRecord[];
  onEdit: (record: QualityRecord) => void;
  currentPage?: number;
  totalItems?: number;
  itemsPerPage?: number;
  onPageChange?: (page: number) => void;
  filters: Record<string, any>;
  onFilter: (field: string, value: any) => void;
  sort: { key: string; order: 'asc' | 'desc' } | null;
  onSort: (key: string) => void;
}

export const QualityTable: React.FC<QualityTableProps> = ({ 
    records, 
    onEdit,
    currentPage = 1,
    totalItems = 0,
    itemsPerPage = 20,
    onPageChange,
    filters,
    onFilter
}) => {
  const { t } = useLanguage();

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50/50 relative">
      <div className="hidden md:block flex-1 overflow-auto table-container p-4 scrollbar-thin">
        <TableContainer>
          {/* Removed min-w-[1800px] to allow fit-to-screen */}
          <Table className="min-w-full">
            <Thead>
              <tr className="h-10">
                <Th className="w-12 text-center sticky left-0 bg-slate-100 z-30">#</Th>
                <FilterableTh 
                    label={t('table.date')} field="date" className="w-24 text-center"
                    currentFilter={filters.date} onFilter={(v) => onFilter('date', v)}
                />
                <FilterableTh 
                    label={t('table.order')} field="orderNumber" className="w-32"
                    currentFilter={filters.orderNumber} onFilter={(v) => onFilter('orderNumber', v)}
                />
                <Th className="w-32">{t('table.part')}</Th>
                {/* Wider Description */}
                <Th className="min-w-[200px] w-auto">{t('table.desc')}</Th>
                <Th className="w-16 text-center">{t('table.qty')}</Th>
                <Th className="w-24 text-center bg-slate-200/50">{t('table.loss')}</Th>
                {/* Compact Unit/Dept */}
                <FilterableTh 
                    label={t('table.unit')} field="responsibleBU" className="w-24 text-center"
                    currentFilter={filters.responsibleBU} onFilter={(v) => onFilter('responsibleBU', v)}
                />
                <FilterableTh 
                    label={t('table.dept')} field="responsibleDepartment" className="w-24 text-center"
                    currentFilter={filters.responsibleDepartment} onFilter={(v) => onFilter('responsibleDepartment', v)}
                />
                {/* Removed Serial ID Column */}
                <FilterableTh 
                    label={t('table.inspector')} field="inspector" className="w-20 text-center"
                    currentFilter={filters.inspector} onFilter={(v) => onFilter('inspector', v)}
                />
                <Th className="w-16 text-center">{t('table.photo')}</Th>
                <Th className="w-24 text-center">{t('table.ncNo')}</Th>
                <FilterableTh 
                    label={t('table.status')} field="status" className="w-24 text-center"
                    currentFilter={filters.status} onFilter={(v) => onFilter('status', v)}
                    options={[{ label: t('status.open'), value: 'Open' }, { label: t('status.closed'), value: 'Closed' }]}
                />
                <Th className="w-16 text-center">{t('table.fixPhoto')}</Th>
              </tr>
            </Thead>
            <Tbody>
              {records.length === 0 ? <TableEmpty colSpan={14} /> : records.map((record, index) => {
                  const visualIndex = (currentPage - 1) * itemsPerPage + index + 1;
                  return (
                    <Tr key={record.id} onClick={() => onEdit(record)}>
                        <Td className="text-center font-bold text-slate-400 sticky left-0 bg-white group-hover:bg-blue-50 z-10">{visualIndex}</Td>
                        <Td className="text-center font-mono text-slate-600 text-[11px]">{safeDate(record.date)}</Td>
                        <Td className="font-medium text-slate-700 text-[11px]">{record.orderNumber}</Td>
                        <Td className="font-bold text-slate-800 text-xs truncate max-w-[120px]" title={record.partName}>
                            {record.partName}
                        </Td>
                        <Td className="text-slate-600 text-xs !whitespace-normal break-words leading-tight max-w-[300px]">
                            <div className="line-clamp-2" title={record.description}>{record.description}</div>
                        </Td>
                        <Td className="text-center font-bold bg-slate-50/20">{record.quantity}</Td>
                        <Td className="text-center font-mono font-bold text-blue-700 bg-blue-50/10 text-[11px]">¥{formatCurrency(record.lossAmount)}</Td>
                        <Td className="text-center text-slate-500 text-[10px]">{record.responsibleBU}</Td>
                        <Td className="text-center text-slate-500 text-[10px] truncate max-w-[100px]" title={record.responsibleDepartment}>{record.responsibleDepartment}</Td>
                        <Td className="text-center text-slate-600 text-xs">{record.inspector}</Td>
                        <Td className="text-center p-1"><Thumbnail src={record.issuePhoto} className="w-7 h-7 mx-auto" /></Td>
                        <Td className="text-center font-mono text-[10px] text-slate-400">{record.nonConformanceNumber}</Td>
                        <Td className="text-center"><StatusBadge status={record.status} size="xs" /></Td>
                        <Td className="text-center p-1"><Thumbnail src={record.rectificationPhoto} className="w-7 h-7 mx-auto" /></Td>
                    </Tr>
                  );
              })}
            </Tbody>
          </Table>
        </TableContainer>
      </div>
      {onPageChange && (
          <div className="bg-white border-t border-gray-100">
            <Pagination currentPage={currentPage} totalItems={totalItems} itemsPerPage={itemsPerPage} onPageChange={onPageChange} />
          </div>
      )}
    </div>
  );
};
