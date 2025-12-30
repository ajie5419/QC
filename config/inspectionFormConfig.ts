// 检验表单统一配置
import { ProcessCategory } from '../types';

export interface FormFieldConfig {
  name: string;
  labelKey: string;  // 翻译键
  type: 'text' | 'number' | 'select' | 'checkbox' | 'date';
  required?: boolean;
  disabled?: boolean;
  options?: Array<{ value: string; label: string }>;
  category?: ProcessCategory | ProcessCategory[]; // 限制显示的类别
  width?: string;
  placeholderKey?: string;
}

// 制造过程表单字段配置
export const manufacturingFormFields: FormFieldConfig[] = [
  {
    name: 'processName',
    labelKey: 'form.process',
    type: 'select',
    required: true,
    category: 'Manufacturing',
  },
  {
    name: 'firstLevelPartName',
    labelKey: 'form.firstLevelPart',
    type: 'text',
    required: true,
    category: 'Manufacturing',
  },
  {
    name: 'partName',
    labelKey: 'form.partName',
    type: 'text',
    required: true,
    category: 'Manufacturing',
  },
  {
    name: 'team',
    labelKey: 'table.team',
    type: 'select',
    required: true,
    category: 'Manufacturing',
  },
  {
    name: 'quantity',
    labelKey: 'form.qty',
    type: 'number',
    required: true,
    category: ['Manufacturing', 'Incoming', 'Project'],
  },
  {
    name: 'qualityRecordFilled',
    labelKey: 'table.qualityRec',
    type: 'checkbox',
    category: 'Manufacturing',
  },
];

// 来料检验表单字段配置
export const incomingFormFields: FormFieldConfig[] = [
  {
    name: 'incomingType',
    labelKey: 'table.type',
    type: 'select',
    required: true,
    category: 'Incoming',
  },
  {
    name: 'supplierName',
    labelKey: 'form.supplierName',
    type: 'select',
    required: true,
    category: 'Incoming',
  },
  {
    name: 'itemName',
    labelKey: 'form.product',
    type: 'text',
    required: true,
    category: 'Incoming',
  },
  {
    name: 'docStatus',
    labelKey: 'form.docStatus',
    type: 'select',
    category: 'Incoming',
  },
];

// 项目检验表单字段配置
export const projectFormFields: FormFieldConfig[] = [
  {
    name: 'projectName',
    labelKey: 'form.projectName',
    type: 'text',
    required: true,
    category: 'Project',
  },
  {
    name: 'shippingDocs',
    labelKey: 'table.docs',
    type: 'text',
    category: 'Project',
  },
  {
    name: 'packingList',
    labelKey: 'table.packing',
    type: 'text',
    category: 'Project',
  },
];

// 通用字段（所有类别都显示）
export const commonFormFields: FormFieldConfig[] = [
  {
    name: 'date',
    labelKey: 'table.date',
    type: 'date',
    required: true,
  },
  {
    name: 'orderNumber',
    labelKey: 'table.order',
    type: 'text',
    required: true,
  },
  {
    name: 'result',
    labelKey: 'table.result',
    type: 'select',
    required: true,
  },
  {
    name: 'inspector',
    labelKey: 'table.inspector',
    type: 'text',
    required: true,
  },
  {
    name: 'remarks',
    labelKey: 'form.remarks',
    type: 'text',
  },
];

// 根据类别获取表单字段
export function getFormFieldsByCategory(category: ProcessCategory): FormFieldConfig[] {
  let categoryFields: FormFieldConfig[] = [];
  
  switch (category) {
    case 'Manufacturing':
      categoryFields = manufacturingFormFields;
      break;
    case 'Incoming':
      categoryFields = incomingFormFields;
      break;
    case 'Project':
      categoryFields = projectFormFields;
      break;
  }
  
  return [...commonFormFields, ...categoryFields];
}

// 获取所有字段的名称（用于类型检查）
export type InspectionFormField = 
  | 'date'
  | 'orderNumber'
  | 'result'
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

// 表单字段默认值
export const formFieldDefaults: Partial<Record<InspectionFormField, any>> = {
  result: 'Pass',
  quantity: 1,
  qualityRecordFilled: false,
  docStatus: '有',
};
