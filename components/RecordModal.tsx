
import React, { useState, useEffect, useMemo } from 'react';
import { QualityRecord, hasPermission, User, isLockedByYear } from '../types';
import { generateAnalysis } from '../services/geminiService';
import { dbService, safeUUID } from '../services/db';
import { useToast } from './Toast';
import { useApp } from '../contexts/AppContext'; 
import { useLanguage } from '../contexts/LanguageContext';
import { useConfirm } from '../contexts/ConfirmContext';
import { getTodayDate, safeDate } from '../utils/dateUtils';
import { isPurchasingDepartment } from '../constants/options';
import { Loader2, Sparkles, Save, Edit, Plus, AlertCircle, Trash2, Lock, RotateCcw, Calculator, Gavel } from 'lucide-react';

import { Modal } from './common/Modal';
import { FormSection } from './common/FormSection';
import { FormInput, FormSelect, FormTextarea } from './common/FormFields';
import { PhotoUploader } from './common/PhotoUploader';

interface RecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: QualityRecord) => void;
  onDelete: (id: string) => void;
  initialData?: QualityRecord | null;
  nextSerial: number;
  currentUser: User | null;
}

export const RecordModal: React.FC<RecordModalProps> = ({ isOpen, onClose, onSave, onDelete, initialData, currentUser }) => {
  const toast = useToast();
  const { t } = useLanguage();
  const { confirm } = useConfirm();
  const { orders, departments, suppliers, refreshMetadata } = useApp();
  const [formData, setFormData] = useState<Partial<QualityRecord>>({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isConflict, setIsConflict] = useState(false);
  
  const [useAutoNC, setUseAutoNC] = useState(false);
  const [nextCalculatedNC, setNextCalculatedNC] = useState('');
  
  // Local state for hourly rate, defaulting to 50 or saved value
  const [localHourlyRate, setLocalHourlyRate] = useState<number>(() => parseFloat(localStorage.getItem('quality_hourly_rate') || '50'));

  const canEdit = hasPermission(currentUser, 'edit_engineering');
  const canDelete = hasPermission(currentUser, 'delete_records');
  const lockedByYear = isLockedByYear(initialData?.date, currentUser);
  const isReadOnly = (!initialData && !canEdit) || (initialData?.status === 'Closed' && currentUser?.role !== 'Admin') || lockedByYear;

  // Extract unique BUs for dropdown
  const uniqueBUs = useMemo(() => Array.from(new Set(departments.map(d => d.bu))).filter(Boolean).sort(), [departments]);
  
  // Logic: Check if selected BU is Purchasing type
  const isPurchasingDept = useMemo(() => isPurchasingDepartment(formData.responsibleBU), [formData.responsibleBU]);

  // Logic: If purchasing, show suppliers. Else show departments filtered by BU.
  const secondLevelOptions = useMemo(() => {
      if (!formData.responsibleBU) return [];
      
      if (isPurchasingDept) {
          // Show Suppliers
          return suppliers.map(s => ({ value: s.name, label: s.name }));
      } else {
          // Show Departments
          return departments
              .filter(d => d.bu === formData.responsibleBU)
              .map(d => ({ value: d.name, label: d.name }));
      }
  }, [departments, suppliers, formData.responsibleBU, isPurchasingDept]);

  useEffect(() => {
    if (isOpen) {
        setError(null); setIsConflict(false); setIsSaving(false);
        dbService.getNextNCNumber().then(setNextCalculatedNC).catch(() => {});
        
        if (initialData) {
          setFormData({ ...initialData });
          setUseAutoNC(!!initialData.nonConformanceNumber);
          // Try to reverse calculate rate if possible, otherwise keep default
          if (initialData.lossHours && initialData.lossAmount && initialData.lossPersonnelCount) {
             const derivedRate = initialData.lossAmount / (initialData.lossHours * initialData.lossPersonnelCount);
             if (!isNaN(derivedRate) && isFinite(derivedRate)) {
                 setLocalHourlyRate(Math.round(derivedRate));
             }
          }
        } else {
          setFormData({ 
              date: getTodayDate(), 
              status: 'Open', 
              quantity: 1, 
              lossPersonnelCount: 1,
              lossHours: 0,
              lossAmount: 0, 
              id: safeUUID(), 
              createdAt: Date.now(), 
              inspector: currentUser?.username || '',
              isClaim: false
          });
          setUseAutoNC(false);
        }
    }
  }, [isOpen, initialData, currentUser]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    if (isReadOnly) return;
    const { name, value, type } = e.target;
    let newValue: any = value;
    if (type === 'number') newValue = value === '' ? 0 : parseFloat(value);

    setFormData(prev => {
        const updated = { ...prev, [name]: newValue };
        
        // Auto calculate loss if personnel or hours change
        if (['lossPersonnelCount', 'lossHours'].includes(name)) {
            const count = name === 'lossPersonnelCount' ? Number(newValue) : Number(prev.lossPersonnelCount || 0);
            const hours = name === 'lossHours' ? Number(newValue) : Number(prev.lossHours || 0);
            updated.lossAmount = Math.round((count * hours * localHourlyRate) * 100) / 100;
        }
        
        // Clear dept if BU changes to avoid mismatch
        if (name === 'responsibleBU') {
            updated.responsibleDepartment = '';
        }

        return updated;
    });
  };

  const handleRateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const newRate = parseFloat(e.target.value) || 0;
      setLocalHourlyRate(newRate);
      localStorage.setItem('quality_hourly_rate', String(newRate));
      
      // Recalculate immediate loss
      setFormData(prev => ({
          ...prev,
          lossAmount: Math.round(((prev.lossPersonnelCount || 0) * (prev.lossHours || 0) * newRate) * 100) / 100
      }));
  };

  const handleAIAnalysis = async () => {
    if (!formData.description || !formData.partName) return toast.warning(t('msg.fillRequired'));
    setIsAnalyzing(true);
    try {
        const result = await generateAnalysis(formData.description, formData.partName);
        setFormData(prev => ({ ...prev, analysis: result.analysis, solution: result.solution }));
        toast.success(t('msg.aiComplete'));
    } catch { toast.error("AI 服务异常"); } finally { setIsAnalyzing(false); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly || isSaving) return;
    if (!formData.orderNumber || !formData.partName || !formData.date || !formData.inspector) return setError(t('msg.fillRequired'));

    setIsSaving(true);
    try {
        const finalRecord = { ...formData, date: safeDate(formData.date), lastEditor: currentUser?.username || 'Guest' } as QualityRecord;
        await onSave(finalRecord);
    } catch (err: any) {
        if (err.message === 'CONCURRENCY_CONFLICT') {
            setIsConflict(true);
            setError("检测到并发冲突，请刷新页面加载最新数据。");
        } else { setError(err.message || "保存失败"); }
    } finally { setIsSaving(false); }
  };

  const handleDelete = async () => {
      if (!initialData) return;
      onDelete(initialData.id);
  };

  return (
    <Modal
        isOpen={isOpen} onClose={onClose} title={initialData ? t('modal.editIssue') : t('modal.newIssue')} maxWidth="max-w-5xl"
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
                    <button onClick={onClose} className="px-6 py-2 rounded-lg border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50">{t('action.cancel')}</button>
                    {!isReadOnly && <button onClick={handleSubmit} disabled={isSaving} className="px-8 py-2 rounded-lg bg-slate-900 text-white text-sm font-bold flex items-center gap-2 shadow-sm disabled:opacity-50">{isSaving ? <Loader2 className="w-4 h-4 animate-spin"/> : <Save className="w-4 h-4" />} {t('action.save')}</button>}
                </div>
            </div>
        }
    >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {error && <div className="md:col-span-12 p-3 bg-red-50 text-red-700 border border-red-200 rounded-lg text-xs font-bold">{error}</div>}
            
            {/* 1. 基础信息 (Basic Info) */}
            <FormSection title="基础信息" color="bg-blue-500" className="md:col-span-12">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <FormInput label={t('form.date')} type="date" name="date" value={formData.date || ''} onChange={handleChange} required disabled={isReadOnly} />
                    <div className="md:col-span-1">
                        <FormInput label={t('form.orderNo')} name="orderNumber" value={formData.orderNumber || ''} onChange={handleChange} list="rec_orders_std" required disabled={isReadOnly} placeholder="输入或选择工单号..." />
                        <datalist id="rec_orders_std">{orders.map(o => <option key={o.orderNumber} value={o.orderNumber}>{o.productName}</option>)}</datalist>
                    </div>
                    <FormInput label="检验员" name="inspector" value={formData.inspector || ''} onChange={handleChange} required disabled={isReadOnly} />
                    <FormSelect label={t('common.status')} name="status" value={formData.status || 'Open'} onChange={handleChange} disabled={isReadOnly}>
                        <option value="Open">{t('status.open')}</option>
                        <option value="Closed">{t('status.closed')}</option>
                    </FormSelect>
                </div>
            </FormSection>

            {/* 2. 详细描述与不合格 (Details) */}
            <FormSection title="详细描述 & 异常" color="bg-red-500" className="md:col-span-8">
                <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-4">
                        <FormInput label={t('form.partName')} name="partName" value={formData.partName || ''} onChange={handleChange} className="col-span-2" required disabled={isReadOnly} />
                        <FormInput label={t('form.qty')} type="number" name="quantity" value={formData.quantity ?? ''} onChange={handleChange} disabled={isReadOnly} />
                    </div>
                    
                    <FormTextarea label={t('form.desc')} name="description" value={formData.description || ''} onChange={handleChange} rows={2} required disabled={isReadOnly} placeholder="请详细描述不合格现象..." />
                    
                    <div className="bg-red-50 p-3 rounded-lg border border-red-100 flex items-center justify-between">
                        <label className="text-xs font-bold text-red-700 uppercase flex items-center gap-2">
                            <AlertCircle className="w-4 h-4"/> 不合格编号 (NC No.)
                        </label>
                        <div className="flex items-center gap-3">
                            <label className="flex items-center gap-1.5 cursor-pointer select-none">
                                <input type="checkbox" checked={useAutoNC} onChange={e => {setUseAutoNC(e.target.checked); if(e.target.checked) setFormData(p=>({...p, nonConformanceNumber: nextCalculatedNC}))}} disabled={isReadOnly} className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"/>
                                <span className="text-xs font-bold text-blue-600">自动排号</span>
                            </label>
                            <input 
                                type="text" 
                                name="nonConformanceNumber" 
                                value={formData.nonConformanceNumber || ''} 
                                onChange={handleChange} 
                                placeholder="例如: KJ-2023-001" 
                                readOnly={useAutoNC || isReadOnly} 
                                className={`w-40 text-xs font-mono border rounded px-2 py-1 outline-none ${useAutoNC ? 'bg-slate-100 text-slate-500' : 'bg-white'}`}
                            />
                        </div>
                    </div>
                </div>
            </FormSection>

            {/* 3. 责任与损失 (Responsibility & Loss) */}
            <FormSection title="责任判定 & 损失评估" color="bg-orange-500" className="md:col-span-4 flex flex-col">
                <div className="space-y-4 flex-1">
                    <div className="grid grid-cols-2 gap-3">
                        <FormSelect label={t('form.bu')} name="responsibleBU" value={formData.responsibleBU || ''} onChange={handleChange} disabled={isReadOnly}>
                            <option value="">{t('common.select')}</option>
                            {uniqueBUs.map(bu => <option key={bu} value={bu}>{bu}</option>)}
                        </FormSelect>
                        
                        <FormSelect 
                            label={isPurchasingDept ? t('form.supplierName') : t('form.deptName')} 
                            name="responsibleDepartment" 
                            value={formData.responsibleDepartment || ''} 
                            onChange={handleChange} 
                            disabled={isReadOnly || !formData.responsibleBU}
                        >
                            <option value="">{t('common.select')}</option>
                            {secondLevelOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                        </FormSelect>
                    </div>

                    <div className="bg-orange-50 rounded-lg p-3 border border-orange-100 space-y-3">
                        <div className="flex items-center gap-2 text-xs font-bold text-orange-800 border-b border-orange-200/50 pb-2 mb-1">
                            <Calculator className="w-3.5 h-3.5"/> 质量损失计算
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <FormInput label={t('form.personnel')} type="number" name="lossPersonnelCount" value={formData.lossPersonnelCount ?? ''} onChange={handleChange} disabled={isReadOnly} className="bg-white" />
                            <FormInput label={t('form.hours')} type="number" name="lossHours" value={formData.lossHours ?? ''} onChange={handleChange} disabled={isReadOnly} className="bg-white" />
                        </div>
                        <div className="grid grid-cols-2 gap-2 items-end">
                            <div>
                                <label className="block text-[10px] font-medium text-orange-700 mb-1">工时费率 (¥/h)</label>
                                <input type="number" value={localHourlyRate} onChange={handleRateChange} disabled={isReadOnly} className="w-full border border-orange-200 rounded-lg px-2 py-1.5 text-sm outline-none text-orange-800 bg-white focus:ring-2 focus:ring-orange-200" />
                            </div>
                            <FormInput label={t('form.lossAmount')} type="number" name="lossAmount" value={formData.lossAmount ?? ''} readOnly className="bg-white font-mono text-red-600 font-bold border-orange-200" />
                        </div>
                        <label className="flex items-center gap-2 cursor-pointer bg-white p-2 rounded border border-orange-200 hover:bg-orange-50 transition-colors">
                            <input 
                                type="checkbox" 
                                checked={formData.isClaim || false} 
                                onChange={e => setFormData(p => ({...p, isClaim: e.target.checked}))} 
                                disabled={isReadOnly} 
                                className="w-4 h-4 text-red-600 rounded border-gray-300 focus:ring-red-500"
                            />
                            <span className={`text-xs font-bold ${formData.isClaim ? 'text-red-600' : 'text-slate-500'} flex items-center gap-1`}>
                                <Gavel className="w-3.5 h-3.5"/> 是否索赔登记 (Claim)
                            </span>
                        </label>
                    </div>
                </div>
            </FormSection>

            {/* 4. AI 智能分析 (AI Analysis) */}
            <FormSection title="智能辅助分析" color="bg-purple-500" className="md:col-span-12" action={!isReadOnly && (
                <button type="button" onClick={handleAIAnalysis} disabled={isAnalyzing} className="px-3 py-1 bg-purple-600 text-white rounded-lg text-[10px] font-bold flex items-center gap-1 hover:bg-purple-700 transition-colors shadow-sm">
                    {isAnalyzing ? <Loader2 className="w-3 h-3 animate-spin"/> : <Sparkles className="w-3 h-3"/>} 智能分析
                </button>
            )}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormTextarea label={t('form.analysis')} name="analysis" value={formData.analysis || ''} onChange={handleChange} rows={3} disabled={isReadOnly} placeholder="根本原因分析..." />
                    <FormTextarea label={t('form.solution')} name="solution" value={formData.solution || ''} onChange={handleChange} rows={3} disabled={isReadOnly} placeholder="纠正预防措施..." />
                </div>
            </FormSection>

            {/* 5. 照片凭证 */}
            <div className="md:col-span-12 grid grid-cols-1 md:grid-cols-2 gap-6">
                <PhotoUploader label="问题照片 (Evidence)" value={formData.issuePhoto} onChange={d => setFormData(p => ({...p, issuePhoto: d}))} disabled={isReadOnly} />
                <PhotoUploader label="整改照片 (Result)" value={formData.rectificationPhoto} onChange={d => setFormData(p => ({...p, rectificationPhoto: d}))} disabled={isReadOnly} color="green" />
            </div>
        </div>
    </Modal>
  );
};
