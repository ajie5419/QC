// 检验表格统一配置
import { ProcessCategory } from '../types';

export interface TableColumnConfig {
  key: string;
  labelKey: string;
  width?: string;
  className?: string;
  filterable?: boolean;
  sortable?: boolean;
  category?: ProcessCategory | ProcessCategory[];
  render?: (value: any, record: any) => React.ReactNode;
}

// 制造过程表格列配置
export const manufacturingTableColumns: TableColumnConfig[] = [
  {
    key: 'processName',
    labelKey: 'table.process',
    width: 'w-24',
    filterable: true,
    category: 'Manufacturing',
  },
  {
    key: 'firstLevelPartName',
    labelKey: 'form.firstLevelPart',
    width: 'w-32',
    category: 'Manufacturing',
  },
  {
    key: 'partName',
    labelKey: 'table.part',
    width: 'min-w-[150px] w-auto',
    category: 'Manufacturing',
  },
  {
    key: 'quantity',
    labelKey: 'table.qty',
    width: 'w-16',
    className: 'text-center',
    category: ['Manufacturing', 'Incoming', 'Project'],
  },
  {
    key: 'team',
    labelKey: 'table.team',
    width: 'w-24',
    filterable: true,
    className: 'text-center',
    category: 'Manufacturing',
  },
  {
    key: 'qualityRecordFilled',
    labelKey: 'table.qualityRec',
    width: 'w-24',
    className: 'text-center',
    category: 'Manufacturing',
    render: (value) => value ? '✓' : '✗',
  },
];

// 来料检验表格列配置
export const incomingTableColumns: TableColumnConfig[] = [
  {
    key: 'incomingType',
    labelKey: 'table.type',
    width: 'w-24',
    filterable: true,
    className: 'text-center',
    category: 'Incoming',
  },
  {
    key: 'supplierName',
    labelKey: 'table.supplier',
    width: 'w-32',
    filterable: true,
    className: 'text-center',
    category: 'Incoming',
  },
  {
    key: 'itemName',
    labelKey: 'form.product',
    width: 'min-w-[180px] w-auto',
    category: 'Incoming',
  },
  {
    key: 'docStatus',
    labelKey: 'table.docs',
    width: 'w-24',
    filterable: true,
    className: 'text-center',
    category: 'Incoming',
  },
];

// 项目检验表格列配置
export const projectTableColumns: TableColumnConfig[] = [
  {
    key: 'projectName',
    labelKey: 'table.project',
    width: 'min-w-[180px] w-auto',
    filterable: true,
    className: 'text-center',
    category: 'Project',
  },
  {
    key: 'shippingDocs',
    labelKey: 'table.docs',
    width: 'w-32',
    category: 'Project',
  },
  {
    key: 'packingList',
    labelKey: 'table.packing',
    width: 'w-32',
    category: 'Project',
  },
];

// 通用列（所有类别都显示）
export const commonTableColumns: TableColumnConfig[] = [
  {
    key: 'date',
    labelKey: 'table.date',
    width: 'w-24',
    filterable: true,
    className: 'text-center',
  },
  {
    key: 'result',
    labelKey: 'table.result',
    width: 'w-20',
    filterable: true,
    className: 'text-center',
  },
  {
    key: 'orderNumber',
    labelKey: 'table.order',
    width: 'w-32',
    filterable: true,
    className: 'text-center',
  },
  {
    key: 'inspector',
    labelKey: 'table.inspector',
    width: 'w-24',
    filterable: true,
    className: 'text-center',
  },
  {
    key: 'remarks',
    labelKey: 'form.remarks',
    width: 'w-40',
  },
];

// 根据类别获取表格列配置
export function getTableColumnsByCategory(category: ProcessCategory): TableColumnConfig[] {
  let categoryColumns: TableColumnConfig[] = [];
  
  switch (category) {
    case 'Manufacturing':
      categoryColumns = manufacturingTableColumns;
      break;
    case 'Incoming':
      categoryColumns = incomingTableColumns;
      break;
    case 'Project':
      categoryColumns = projectTableColumns;
      break;
  }
  
  return [...commonTableColumns, ...categoryColumns];
}

// 获取所有列的键（用于类型检查）
export type InspectionTableColumn = 
  | 'date'
  | 'result'
  | 'orderNumber'
  | 'inspector'
  | 'remarks'
  | 'processName'
  | 'firstLevelPartName'
  | 'partName'
  | 'team'
  | 'quantity'
  | 'qualityRecordFilled'
  | 'incomingType'
  | 'supplierName'
  | 'itemName'
  | 'docStatus'
  | 'projectName'
  | 'shippingDocs'
  | 'packingList';
