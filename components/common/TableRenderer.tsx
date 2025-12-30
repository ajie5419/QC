// 表格渲染组件
import React from 'react';
import { TableColumnConfig } from '../../config/inspectionTableConfig';
import { InspectionRecord } from '../../types';
import { useLanguage } from '../../contexts/LanguageContext';

interface TableRendererProps {
  columns: TableColumnConfig[];
  records: InspectionRecord[];
  currentCategory: string;
  onRowClick?: (record: InspectionRecord) => void;
}

export const TableRenderer: React.FC<TableRendererProps> = ({
  columns,
  records,
  currentCategory,
  onRowClick,
}) => {
  const { t } = useLanguage();

  // 渲染表格单元格内容
  const renderCellContent = (column: TableColumnConfig, record: InspectionRecord) => {
    const value = record[column.key as keyof InspectionRecord];
    
    if (column.render) {
      return column.render(value, record);
    }
    
    // 默认渲染逻辑
    switch (column.key) {
      case 'result':
        const resultColor = {
          'Pass': 'bg-green-100 text-green-800 border-green-200',
          'Fail': 'bg-red-100 text-red-800 border-red-200',
          'Conditional': 'bg-amber-100 text-amber-800 border-amber-200',
        }[value as string] || 'bg-gray-100 text-gray-800 border-gray-200';
        
        return (
          <span className={`px-2 py-0.5 rounded border text-xs font-bold ${resultColor}`}>
            {t(`inspection.${(value as string)?.toLowerCase()}`)}
          </span>
        );
      
      case 'qualityRecordFilled':
        return value ? (
          <span className="text-green-600 font-bold">✓</span>
        ) : (
          <span className="text-red-600 font-bold">✗</span>
        );
      
      case 'firstLevelPartName':
        return (
          <div className="line-clamp-2" title={value || '-'}>
            {value || '-'}
          </div>
        );
      
      case 'partName':
        return (
          <div className="text-slate-600 font-medium text-xs !whitespace-normal break-words max-w-[150px]">
            {value || '-'}
          </div>
        );
      
      case 'team':
        return (
          <div className="text-[10px] text-slate-500 font-bold text-center">
            {value || '-'}
          </div>
        );
      
      default:
        return value || '-';
    }
  };

  return (
    <table className="min-w-full divide-y divide-gray-200">
      <thead className="bg-gray-50">
        <tr>
          <th className="w-10 text-center sticky left-0 bg-slate-100 z-30">#</th>
          {columns.map(column => (
            <th
              key={column.key}
              className={`px-3 py-2 text-xs font-medium text-gray-500 uppercase tracking-wider ${column.className || ''} ${column.width || ''}`}
            >
              {t(column.labelKey)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="bg-white divide-y divide-gray-200">
        {records.map((record, index) => (
          <tr
            key={record.id}
            onClick={() => onRowClick?.(record)}
            className={`hover:bg-gray-50 ${onRowClick ? 'cursor-pointer' : ''}`}
          >
            <td className="px-3 py-2 text-sm text-gray-500 text-center sticky left-0 bg-white">
              {index + 1}
            </td>
            {columns.map(column => (
              <td
                key={`${record.id}-${column.key}`}
                className={`px-3 py-2 text-sm ${column.className || ''}`}
              >
                {renderCellContent(column, record)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
};
