import React, { useState, useEffect, useMemo } from 'react';
import * as ReactRouterDOM from 'react-router-dom';
import { InspectionRecord, ProcessCategory, hasPermission, QualityPlan, ITPItem, isLockedByYear, User, Department, InspectionResult } from '../types';
import { dbService, safeUUID } from '../services/db';
import { useLanguage } from '../contexts/LanguageContext';
import { useApp } from '../contexts/AppContext'; 
import { useConfirm } from '../contexts/ConfirmContext';
import { getTodayDate } from '../utils/dateUtils';
import { Save, Trash2, ClipboardCheck, Factory, Truck, Ship, BookOpen, AlertTriangle, ShieldAlert, List, Lock, CheckCircle2, XCircle, AlertCircle, ArrowRight, User as UserIcon, Loader2 } from 'lucide-react';
import { MANUFACTURING_PROCESSES, INCOMING_TYPES } from '../constants/options';

import { Modal } from './common/Modal';
import { FormSection } from './common/FormSection';
import { DynamicFormField } from './common/DynamicFormField';
import { PhotoUploader } from './common/PhotoUploader';
import { getFormFieldsByCategory, formFieldDefaults } from '../config/inspectionFormConfig';

const { useNavigate } = ReactRouterDOM;

interface InspectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: InspectionRecord) => void;
  onDelete: (id: string) => void;
  initialData: InspectionRecord | null;
  defaultCategory?: ProcessCategory;
  currentUser: User | null;
}

export const InspectionModal: React.FC<InspectionModalProps> = ({ 
  isOpen, onClose, onSave, onDelete, initialData, defaultCategory = 'Manufacturing', currentUser
}) => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { confirm } = useConfirm();
  const { orders: availableOrders, departments: availableDepts, suppliers: availableSuppliers } = useApp(); 
  
  const [formData, setFormData] = useState<Partial<InspectionRecord>>({});
  const [category, setCategory] = useState<ProcessCategory>(defaultCategory);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const canEdit = hasPermission(currentUser, 'edit_inspection');
  const canDelete = hasPermission(currentUser, 'delete_records');
  const lockedByYear = isLockedByYear(initialData?.date, currentUser);
  const isReadOnly = !canEdit || lockedByYear;

  // 获取当前类别的表单字段配置
  const formFields = useMemo(() => getFormFieldsByCategory(category), [category]);

  useEffect(() => {
    if (isOpen) {
        setError(null);
        if (initialData) {
            setFormData(initialData); 
            setCategory(initialData.category);
        } else {
            const defaultData: Partial<InspectionRecord> = {
                id: safeUUID(), 
                category: defaultCategory, 
                date: getTodayDate(), 
                inspector: currentUser?.username || '', 
                result: 'Pass', 
                reporter: currentUser?.username || '', 
                quantity: 1, 
                docStatus: t('common.yes'), 
                qualityRecordFilled: false, 
                packingListPhotos: [], 
                createdAt: Date.now()
            };
            
            // 应用字段默认值
            Object.entries(formFieldDefaults).forEach(([key, value]) => {
                defaultData[key as keyof InspectionRecord] = value;
            });
            
            setFormData(defaultData);
            setCategory(defaultCategory);
        }
    }
  }, [isOpen, initialData, currentUser, defaultCategory, t]);

  const handleFieldChange = (name: string, value: any) => {
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newCategory = e.target.value as ProcessCategory;
    setCategory(newCategory);
    
    // 切换类别时，保留通用字段，清除类别特定字段
    const commonFields = ['date', 'orderNumber', 'result', 'inspector', 'remarks', 'quantity'];
    const newData: Partial<InspectionRecord> = {};
    
    commonFields.forEach(field => {
      if (formData[field as keyof InspectionRecord] !== undefined) {
        newData[field as keyof InspectionRecord] = formData[field as keyof InspectionRecord];
      }
    });
    
    newData.category = newCategory;
    setFormData(newData);
  };

  const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      
      // 验证必填字段
      const requiredFields = formFields.filter(field => field.required);
      const missingFields = requiredFields.filter(field => {
        const value = formData[field.name as keyof InspectionRecord];
        return value === undefined || value === null || value === '';
      });
      
      if (missingFields.length > 0) {
          const fieldNames = missingFields.map(field => t(field.labelKey)).join(', ');
          return setError(t('msg.fillRequiredFields', { fields: fieldNames }));
      }
      
      if (formData.id) {
          setIsSaving(true);
          try {
              await onSave(formData as InspectionRecord);
          } catch (e) {
              console.error(e);
              setError(t('msg.failed'));
          } finally {
              setIsSaving(false);
          }
      }
  };

  const handleDelete = async () => {
      if (!initialData) return;
      onDelete(initialData.id);
  };

  const inspectionResults: {id: InspectionResult, label: string, color: string, icon: any}[] = [
      { id: 'Pass', label: t('inspection.pass'), color: 'bg-green-500', icon: CheckCircle2 },
      { id: 'Fail', label: t('inspection.fail'), color: 'bg-red-500', icon: XCircle },
      { id: 'Conditional', label: t('inspection.conditional'), color: 'bg-amber-500', icon: AlertCircle }
  ];

  // 获取字段选项
  const getFieldOptions = (fieldName: string) => {
    switch (fieldName) {
      case 'processName':
        return [{value:'',label:t('common.select')}, ...MANUFACTURING_PROCESSES.map(p => ({value: p, label: p}))];
      case 'incomingType':
        return [{value:'',label:t('common.select')}, ...INCOMING_TYPES.map(p => ({value: p, label: p}))];
      case 'result':
        return inspectionResults.map(r => ({value: r.id, label: r.label}));
      case 'docStatus':
        return [{value:'有',label:'有'},{value:'无',label:'无'}];
      case 'orderNumber':
        return availableOrders.map(o => ({ value: o.orderNumber, label: o.orderNumber }));
      case 'team':
        // Link to Suppliers only (as requested)
        return [{value:'',label:t('common.select')}, ...availableSuppliers.map(s => ({ value: s.name, label: s.name }))];
      case 'supplierName':
        // Link to Suppliers
        return [{value:'',label:t('common.select')}, ...availableSuppliers.map(s => ({ value: s.name, label: s.name }))];
      default:
        return [];
    }
  };

  return (
    <Modal
        isOpen={isOpen} onClose={onClose} title={initialData ? t('modal.editRecord') : t('modal.newRecord')}
        className="max-w-4xl"
        footer={
            <div className="flex justify-between items-center w-full">
                <div>
                    {initialData && canDelete && !lockedByYear && (
                        <button
                            type="button"
                            onClick={handleDelete}
                            disabled={isSaving}
                            className="px-6 py-2 rounded-lg border border-red-200 bg-red-50 text-red-600 text-sm font-bold hover:bg-red-100 flex items-center gap-2 transition-all disabled:opacity-50"
                        >
                            <Trash2 className="w-4 h-4" />
                            {t('action.delete')}
                        </button>
                    )}
                </div>
                <div className="flex gap-3">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSaving}
                        className="px-6 py-2 rounded-lg border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50 transition-all disabled:opacity-50"
                    >
                        {t('action.cancel')}
                    </button>
                    {!isReadOnly && (
                        <button
                            onClick={handleSubmit}
                            disabled={isSaving}
                            className="px-8 py-2 rounded-lg bg-slate-900 text-white text-sm font-bold flex items-center gap-2 shadow-sm hover:bg-slate-800 transition-all disabled:opacity-50"
                        >
                            {isSaving ? <Loader2 className="w-4 h-4 animate-spin"/> : <Save className="w-4 h-4" />}
                            {t('action.save')}
                        </button>
                    )}
                </div>
            </div>
        }
    >
        <form className="space-y-6">
            {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded text-sm font-bold flex items-center gap-2"><AlertCircle className="w-4 h-4"/> {error}</div>}
            
            {/* 类别选择 */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="col-span-full">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        {t('table.category')}
                    </label>
                    <div className="flex gap-2">
                        {(['Manufacturing', 'Incoming', 'Project'] as ProcessCategory[]).map(cat => {
                            const labelKey = {
                                'Manufacturing': 'inspection.manufacturing',
                                'Incoming': 'inspection.incoming',
                                'Project': 'inspection.shipping'
                            }[cat] || `category.${cat.toLowerCase()}`;
                            
                            return (
                                <button
                                    key={cat}
                                    type="button"
                                    onClick={() => {
                                        setCategory(cat);
                                        handleFieldChange('category', cat);
                                    }}
                                    className={`flex-1 px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                                        category === cat 
                                            ? 'bg-teal-100 border-teal-500 text-teal-700' 
                                            : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                                    }`}
                                >
                                    {t(labelKey)}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* 动态表单字段 */}
            <FormSection title={t('planGeneral')} color="bg-teal-500">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {formFields.map(field => (
                        <div 
                            key={field.name} 
                            className={field.name === 'remarks' ? 'col-span-full' : ''}
                        >
                            <DynamicFormField
                                config={field}
                                value={formData[field.name as keyof InspectionRecord]}
                                onChange={handleFieldChange}
                                disabled={isReadOnly}
                                options={getFieldOptions(field.name)}
                            />
                        </div>
                    ))}
                </div>
            </FormSection>

            {/* 照片上传 */}
            {category === 'Project' && (
                <FormSection title={t('form.photos')} icon={ClipboardCheck}>
                    <PhotoUploader
                        label={t('action.uploadPhoto')}
                        photos={formData.packingListPhotos || []}
                        onPhotosChange={(photos) => handleFieldChange('packingListPhotos', photos)}
                        disabled={isReadOnly}
                        maxPhotos={10}
                    />
                </FormSection>
            )}
        </form>
    </Modal>
  );
};
