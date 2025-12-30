
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { AfterSalesRecord, User, hasPermission, isLockedByYear, QualityRecord } from '../types';
import { dbService, safeUUID } from '../services/db';
import { LifeBuoy, Save, Trash2, AlertCircle, Loader2, RefreshCw, Calendar, Clock, PenTool, Wrench, Link } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useApp } from '../contexts/AppContext'; 
import { useConfirm } from '../contexts/ConfirmContext';
import { getTodayDate } from '../utils/dateUtils';
import { isPurchasingDepartment, FEEDBACK_SOURCES, AS_STATUS_VALUES, FAILURE_TYPES, FAILURE_CAUSES } from '../constants/options';
import { useToast } from './Toast';

import { Modal } from './common/Modal';
import { FormSection } from './common/FormSection';
import { FormInput, FormSelect, FormTextarea } from './common/FormFields';
import { PhotoUploader } from './common/PhotoUploader';

interface AfterSalesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: AfterSalesRecord) => Promise<void>; 
  onDelete: (id: string) => void;
  initialData: AfterSalesRecord | null;
  currentUser: User | null;
}

type AfterSalesFormData = Partial<AfterSalesRecord> & {
    orderNumber?: string;
    projectName?: string;
    claimStatus?: string;
};

const getInitialFormData = (username: string): AfterSalesFormData => ({
    id: safeUUID(),
    occurDate: getTodayDate(),
    shipDate: '', 
    quantity: 1,
    qualityLoss: 0,
    actualClaim: 0,
    claimStatus: 'New',
    photos: [],
    isClaim: false,
    createdAt: Date.now(),
    respDept: '',
    supplierBrand: '',
    feedbackDept: '售后服务部',
    issueDescription: '',
    solution: '',
    actualSolution: '',
    remarks: '',
    warrantyStatus: 'In Warranty'
});

export const AfterSalesModal: React.FC<AfterSalesModalProps> = ({ 
  isOpen, onClose, onSave, onDelete, initialData, currentUser
}) => {
  const { t } = useLanguage();
  const { confirm } = useConfirm();
  const toast = useToast();
  const { orders: availableOrders, departments: availableDepts, suppliers: availableSuppliers } = useApp(); 
  
  const [formData, setFormData] = useState<AfterSalesFormData>({});
  const [selectedBU, setSelectedBU] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isConflict, setIsConflict] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCreatingLink, setIsCreatingLink] = useState(false);
  
  const canEdit = hasPermission(currentUser, 'edit_aftersales');
  const canDelete = hasPermission(currentUser, 'delete_records');
  const lockedByYear = isLockedByYear(initialData?.occurDate || initialData?.createdAt, currentUser);
  const isReadOnly = (initialData?.claimStatus === 'Closed' && currentUser?.role !== 'Admin') || !canEdit || lockedByYear;

  const uniqueBUs = useMemo(() => 
      Array.from(new Set(availableDepts.map(d => d.bu))).filter(Boolean).sort(), 
  [availableDepts]);

  // Logic: Check if selected BU is Purchasing type
  const isPurchasingDept = useMemo(() => isPurchasingDepartment(selectedBU), [selectedBU]);

  // Logic: If purchasing, show suppliers. Else show departments filtered by BU.
  const secondLevelOptions = useMemo(() => {
      if (!selectedBU) return [];
      
      if (isPurchasingDept) {
          // Show Suppliers
          return availableSuppliers.map(s => ({ value: s.name, label: s.name }));
      } else {
          // Show Departments
          return availableDepts
              .filter(d => d.bu === selectedBU)
              .map(d => ({ value: d.name, label: d.name }));
      }
  }, [availableDepts, availableSuppliers, selectedBU, isPurchasingDept]);

  // Feedback Dept Options from Department DB
  const feedbackOptions = useMemo(() => 
      availableDepts.map(d => ({ value: d.name, label: d.name })),
  [availableDepts]);

  const orderOptions = useMemo(() => 
      availableOrders.map(o => <option key={o.orderNumber} value={o.orderNumber}>{o.productName}</option>), 
  [availableOrders]);

  useEffect(() => {
    if (isOpen) {
        setError(null); 
        setIsConflict(false); 
        setIsSaving(false);
        setIsRefreshing(false);
        setIsCreatingLink(false);

        if (initialData) {
            setFormData({ ...initialData });
            if (initialData.respDept) {
                // Determine if it was a purchasing/supplier entry or regular dept entry
                // Try to find if respDept matches a Supplier
                const isSupplier = availableSuppliers.some(s => s.name === initialData.respDept);
                if (isSupplier) {
                    const purchasingBU = uniqueBUs.find(bu => isPurchasingDepartment(bu));
                    if (purchasingBU) setSelectedBU(purchasingBU);
                } else {
                    const found = availableDepts.find(d => d.name === initialData.respDept);
                    if (found) setSelectedBU(found.bu);
                }
            } else {
                setSelectedBU('');
            }
        } else {
            setFormData(getInitialFormData(currentUser?.username || ''));
            setSelectedBU('');
        }
    }
  }, [isOpen, initialData, availableDepts, availableSuppliers, uniqueBUs, currentUser]);

  // Warranty Auto-Calculation Logic
  useEffect(() => {
      if (formData.shipDate && formData.occurDate && !isReadOnly && !initialData) {
          const ship = new Date(formData.shipDate);
          const occur = new Date(formData.occurDate);
          if (!isNaN(ship.getTime()) && !isNaN(occur.getTime())) {
             const diffTime = occur.getTime() - ship.getTime();
             const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
             if (diffDays > 540) {
                 setFormData(prev => ({ ...prev, warrantyStatus: 'Expired' }));
             } else {
                 setFormData(prev => ({ ...prev, warrantyStatus: 'In Warranty' }));
             }
          }
      }
  }, [formData.shipDate, formData.occurDate, isReadOnly, initialData]);

  const handleOrderChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value;
      const order = availableOrders.find(o => o.orderNumber === val);
      
      setFormData(prev => ({
          ...prev,
          orderNumber: val,
          projectName: order?.customerName || prev.projectName,
          productType: order?.productName || prev.productType,
          shipDate: order?.deliveryDate || prev.shipDate
      }));
  }, [availableOrders]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    if (isReadOnly) return;
    const { name, value, type } = e.target;
    let newValue: string | number | boolean = value;
    if (type === 'number') newValue = value === '' ? 0 : parseFloat(value);
    setFormData(prev => ({ ...prev, [name]: newValue }));
  };

  const handleBUChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
      setSelectedBU(e.target.value);
      setFormData(prev => ({ ...prev, respDept: '' }));
  };

  const handlePhotoAdd = (url: string) => {
      setFormData(prev => ({ ...prev, photos: [...(prev.photos || []), url] }));
  };

  const handlePhotoRemove = (index: number) => {
      setFormData(prev => ({ ...prev, photos: prev.photos?.filter((_, i) => i !== index) }));
  };

  const handleRefreshData = async () => {
      if (!formData.id) return;
      setIsRefreshing(true);
      try {
          const freshRecord = await dbService.getAfterSalesRecord(formData.id);
          if (freshRecord) {
              setFormData({ ...freshRecord });
              setIsConflict(false);
              setError(null);
          } else {
              setError("无法获取最新数据，记录可能已被删除。");
          }
      } catch (e) {
          setError("刷新失败，请检查网络连接。");
      } finally {
          setIsRefreshing(false);
      }
  };

  // --- New Feature: Link to Engineering ---
  const handleLinkToEngineering = async () => {
      if (!formData.id || !formData.orderNumber || !formData.issueDescription) {
          toast.warning(t('msg.fillRequired'));
          return;
      }
      
      const ok = await confirm({
          title: t('form.initiateRectification'),
          message: "确定要根据此售后反馈创建一条新的工程质量整改单吗？",
          confirmText: t('action.confirm')
      });

      if (!ok) return;

      setIsCreatingLink(true);
      try {
          // 1. Get next Serial
          const serial = await dbService.getNextSerialNumber();
          
          // 2. Create Engineering Record
          const newEngRecord: QualityRecord = {
              id: safeUUID(),
              serialNumber: serial,
              date: getTodayDate(),
              orderNumber: formData.orderNumber,
              partName: formData.productType || formData.projectName || 'Unknown',
              description: `[售后转入 AS-${formData.serialNumber}] ${formData.issueDescription}`,
              quantity: formData.quantity || 1,
              status: 'Open',
              isClaim: false,
              lossAmount: 0,
              lossHours: 0,
              lossPersonnelCount: 0,
              responsibleBU: selectedBU,
              responsibleDepartment: formData.respDept,
              sourceAfterSalesId: formData.id,
              inspector: currentUser?.username || 'System',
              createdAt: Date.now(),
              nonConformanceNumber: ''
          };
          
          await dbService.saveRecord(newEngRecord);

          // 3. Update AS Record with Link
          const updatedAS = { ...formData, linkedEngineeringId: newEngRecord.id } as AfterSalesRecord;
          await onSave(updatedAS);
          
          setFormData(updatedAS);
          toast.success(`${t('msg.linkCreated')} SQ-${serial}`);
      } catch (e: any) {
          toast.error(e.message || t('msg.failed'));
      } finally {
          setIsCreatingLink(false);
      }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || isSaving) return;
    
    if (!formData.orderNumber || !formData.projectName || !formData.issueDescription) {
        return setError(t('msg.fillRequired'));
    }
    
    if (isPurchasingDept && formData.respDept) {
        formData.supplierBrand = formData.respDept;
    }

    setIsSaving(true); 
    setError(null);

    try {
        await onSave(formData as AfterSalesRecord);
    } catch (err: any) {
        const msg = err.message || '';
        if (msg.includes('CONCURRENCY_CONFLICT')) {
            setIsConflict(true);
            setError("数据冲突：该记录已被其他人修改。请刷新以获取最新数据。");
        } else { 
            setError(msg || t('msg.failed')); 
        }
    } finally { 
        setIsSaving(false); 
    }
  };

  const handleDelete = async () => {
      if (!initialData) return;
      const ok = await confirm({
          title: t('action.confirmDelete'),
          message: t('msg.confirmDeleteMsg'),
          type: 'danger',
          confirmText: t('action.delete')
      });
      if (ok) onDelete(initialData.id);
  };

  return (
    <Modal
        isOpen={isOpen} onClose={onClose} 
        title={initialData ? t('modal.editIssue') : t('modal.newIssue')}
        subTitle={formData.serialNumber ? `追踪 ID: AS-${formData.serialNumber}` : '系统自动分配 ID...'} 
        icon={<LifeBuoy className="w-5 h-5 text-green-600" />}
        footer={
            <div className="flex justify-between items-center w-full">
                <div>
                    {initialData && canDelete && !lockedByYear && (
                        <button onClick={handleDelete} className="px-6 py-2 rounded-lg border border-red-200 bg-red-50 text-red-600 text-sm font-bold hover:bg-red-100 flex items-center gap-2 transition-all">
                            <Trash2 className="w-4 h-4" /> {t('action.delete')}
                        </button>
                    )}
                </div>
                <div className="flex gap-3">
                    <button onClick={onClose} className="px-6 py-2 rounded-lg border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50 transition-all">{t('action.cancel')}</button>
                    {!isReadOnly && (
                        <button onClick={handleSubmit} disabled={isSaving || isConflict} className="px-8 py-2 rounded-lg bg-slate-900 text-white text-sm font-bold flex items-center gap-2 shadow-sm hover:bg-slate-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                            {isSaving ? <Loader2 className="w-4 h-4 animate-spin"/> : <Save className="w-4 h-4" />} {t('action.save')}
                        </button>
                    )}
                </div>
            </div>
        }
    >
        <div className={`grid grid-cols-1 md:grid-cols-2 gap-6 ${isReadOnly ? 'opacity-80 pointer-events-none' : ''}`}>
            
            {error && (
                <div className="md:col-span-2 p-3 bg-red-50 text-red-700 border border-red-200 border rounded-lg text-xs flex items-center justify-between gap-2 font-bold animate-in slide-in-from-top-2">
                    <div className="flex items-center gap-2"><AlertCircle className="w-4 h-4"/> {error}</div>
                    {isConflict && (
                        <button 
                            type="button"
                            onClick={handleRefreshData}
                            disabled={isRefreshing}
                            className="px-3 py-1 bg-white border border-red-200 rounded hover:bg-red-50 text-xs flex items-center gap-1 shadow-sm disabled:opacity-70"
                        >
                            {isRefreshing ? <Loader2 className="w-3 h-3 animate-spin"/> : <RefreshCw className="w-3 h-3"/>} 
                            刷新并覆盖
                        </button>
                    )}
                </div>
            )}
            
            {/* 1. Project Info */}
            <FormSection title={t('form.projectInfo')} color="bg-slate-400" className="md:col-span-2">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="md:col-span-1">
                        <FormInput 
                            label={t('form.orderNo')} 
                            name="orderNumber" 
                            value={formData.orderNumber || ''} 
                            onChange={handleOrderChange} 
                            list="as_orders" 
                            required 
                            disabled={isReadOnly}
                            placeholder={t('action.search')} 
                        />
                        <datalist id="as_orders">{orderOptions}</datalist>
                    </div>
                    <FormInput label={t('form.projectName')} name="projectName" value={formData.projectName || ''} onChange={handleChange} className="md:col-span-2" required disabled={isReadOnly} />
                    <FormInput label={t('form.productType')} name="productType" value={formData.productType || ''} onChange={handleChange} disabled={isReadOnly} />
                </div>
            </FormSection>

            {/* 2. Timeline & Status (Granular) */}
            <FormSection title={t('form.timeline')} color="bg-orange-400" className="md:col-span-2">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <FormInput label={t('form.shipDate')} type="date" name="shipDate" value={formData.shipDate || ''} onChange={handleChange} disabled={isReadOnly} />
                    <FormInput label={t('form.occurDate')} type="date" name="occurDate" value={formData.occurDate || ''} onChange={handleChange} disabled={isReadOnly} />
                    <FormSelect label={t('form.warranty')} name="warrantyStatus" value={formData.warrantyStatus || ''} onChange={handleChange} disabled={isReadOnly} options={[{value:'In Warranty', label:t('status.inwarranty')}, {value:'Expired', label:t('status.expired')}, {value:'Unknown', label:'Unknown'}]} />
                    <FormSelect 
                        label={t('common.status')} 
                        name="claimStatus" 
                        value={formData.claimStatus || 'New'} 
                        onChange={handleChange} 
                        disabled={isReadOnly} 
                        options={AS_STATUS_VALUES.map(s => ({ value: s, label: t(`status.${s.toLowerCase().replace(/\s/g, '')}`) || s }))} 
                    />
                </div>
            </FormSection>

            {/* 3. Issue & Standardization (New Section for Failure Codes) */}
            <FormSection title={t('form.standardization')} color="bg-purple-500" className="md:col-span-2">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormSelect 
                        label={t('form.failureType')} 
                        name="failureType" 
                        value={formData.failureType || ''} 
                        onChange={handleChange} 
                        disabled={isReadOnly} 
                        options={[{value:'',label:t('common.select')}, ...FAILURE_TYPES.map(s => ({value: s, label: s}))]} 
                    />
                    <FormSelect 
                        label={t('form.failureCause')} 
                        name="failureCause" 
                        value={formData.failureCause || ''} 
                        onChange={handleChange} 
                        disabled={isReadOnly} 
                        options={[{value:'',label:t('common.select')}, ...FAILURE_CAUSES.map(s => ({value: s, label: s}))]} 
                    />
                </div>
            </FormSection>

            <FormTextarea 
                label={t('form.issue')} 
                name="issueDescription" 
                value={formData.issueDescription || ''} 
                onChange={handleChange} 
                rows={3} 
                className="md:col-span-2" 
                required 
                disabled={isReadOnly} 
            />
            
            {/* 4. Finance & Responsibility */}
            <FormSection title={t('form.finance')} color="bg-blue-500" className="md:col-span-2">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                    <div className="flex flex-col gap-1 md:col-span-2">
                        <label className="text-xs text-gray-500 font-bold">{t('form.respDept')}</label>
                        <div className="flex gap-2">
                            <FormSelect value={selectedBU} onChange={handleBUChange} disabled={isReadOnly}>
                                <option value="">{t('form.bu')}...</option>
                                {uniqueBUs.map(b => <option key={b} value={b}>{b}</option>)}
                            </FormSelect>
                            <FormSelect name="respDept" value={formData.respDept || ''} onChange={handleChange} disabled={!selectedBU || isReadOnly} options={[{value:'',label: isPurchasingDept ? t('form.supplierName') : t('common.dept')}, ...secondLevelOptions]} />
                        </div>
                    </div>
                    <FormInput label={t('form.qualityLoss')} type="number" name="qualityLoss" value={formData.qualityLoss ?? ''} onChange={handleChange} className="font-mono" disabled={isReadOnly} />
                    <div className="flex gap-2 items-end">
                        <div className="flex-1">
                            <FormInput label={t('form.claimAmount')} type="number" name="actualClaim" value={formData.actualClaim ?? ''} onChange={handleChange} className="font-mono text-orange-600" disabled={isReadOnly} />
                        </div>
                        <label className="flex items-center gap-1.5 mb-2 cursor-pointer bg-red-50 px-2 py-1.5 rounded-lg border border-red-100 hover:bg-red-100 transition-colors">
                            <input 
                                type="checkbox" 
                                checked={formData.isClaim || false} 
                                onChange={(e) => setFormData(prev => ({ ...prev, isClaim: e.target.checked }))}
                                disabled={isReadOnly}
                                className="w-3.5 h-3.5 text-red-600 rounded border-red-300 focus:ring-red-500"
                            />
                            <span className="text-[10px] font-bold text-red-600">{t('form.registerClaim')}</span>
                        </label>
                    </div>
                </div>
            </FormSection>

            {/* 5. Resolution & Closed Loop */}
            <FormSection title={t('form.resolution')} color="bg-green-500" className="md:col-span-2" action={
                initialData && !lockedByYear && canEdit && !formData.linkedEngineeringId && (
                    <button 
                        type="button" 
                        onClick={handleLinkToEngineering} 
                        disabled={isCreatingLink}
                        className="flex items-center gap-1 text-[10px] font-bold bg-blue-100 text-blue-700 px-2 py-1 rounded hover:bg-blue-200 transition-colors disabled:opacity-50"
                    >
                        {isCreatingLink ? <Loader2 className="w-3 h-3 animate-spin"/> : <Wrench className="w-3 h-3"/>}
                        {t('form.initiateRectification')}
                    </button>
                )
            }>
                 {formData.linkedEngineeringId && (
                     <div className="mb-3 p-2 bg-blue-50 border border-blue-100 rounded flex items-center gap-2 text-xs text-blue-700 font-bold">
                         <Link className="w-3 h-3" /> {t('form.linkedIssue')}: SQ-Link-Active
                     </div>
                 )}
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormTextarea 
                        label={t('form.solution')} 
                        name="solution" 
                        value={formData.solution || ''} 
                        onChange={handleChange} 
                        rows={2} 
                        disabled={isReadOnly} 
                        placeholder={t('form.tempAction')}
                    />
                    <FormTextarea 
                        label={t('form.finalSolution')} 
                        name="actualSolution" 
                        value={formData.actualSolution || ''} 
                        onChange={handleChange} 
                        rows={2} 
                        disabled={isReadOnly} 
                        placeholder={t('form.rootAction')}
                    />
                 </div>
            </FormSection>

            {/* 6. Evidence Photos */}
            <div className="md:col-span-2">
                <label className="text-xs font-bold text-gray-400 uppercase mb-2 block">{t('form.evidence')}</label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {formData.photos?.map((p, i) => (
                        <PhotoUploader 
                            key={i} 
                            value={p} 
                            onChange={()=>{}} 
                            onRemove={() => handlePhotoRemove(i)} 
                            disabled={isReadOnly} 
                            className="min-h-[120px]"
                        />
                    ))}
                    {!isReadOnly && (
                        <PhotoUploader 
                            label="+" 
                            onChange={handlePhotoAdd} 
                            className="min-h-[120px] border-dashed"
                        />
                    )}
                </div>
            </div>
        </div>
    </Modal>
  );
};
