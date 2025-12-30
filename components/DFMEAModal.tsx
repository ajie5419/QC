
import React, { useEffect } from 'react';
import { DFMEARecord, User, hasPermission, isLockedByYear } from '../types';
import { safeUUID } from '../services/db';
import { Save, BrainCircuit, ShieldAlert, AlertTriangle, Edit3, Trash2, Lock, Zap, Target, ClipboardList, Archive } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useApp } from '../contexts/AppContext'; 
import { useConfirm } from '../contexts/ConfirmContext';
import { useForm, useWatch } from 'react-hook-form';

// Shared Components
import { Modal } from './common/Modal';
import { FormSection } from './common/FormSection';

interface DFMEAModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: DFMEARecord) => void;
  onDelete: (id: string) => void;
  initialData: DFMEARecord | null;
  currentUser: User | null;
  nextSerial?: number;
  defaultProject?: string;
}

export const DFMEAModal: React.FC<DFMEAModalProps> = ({ 
  isOpen, onClose, onSave, onDelete, initialData, currentUser, nextSerial, defaultProject
}) => {
  const { t } = useLanguage();
  const { confirm } = useConfirm();
  const { orders: availableOrders } = useApp(); 
  
  const canEdit = hasPermission(currentUser, 'edit_planning');
  const lockedByYear = isLockedByYear(initialData?.createdAt, currentUser);
  const isReadOnly = !canEdit || lockedByYear;

  const { register, handleSubmit, control, setValue, reset, watch, formState: { errors } } = useForm<DFMEARecord>({
      defaultValues: {
          severity: 1,
          occurrence: 1,
          detection: 1,
          rpn: 1,
          status: 'Open'
      }
  });

  const currentStatus = watch('status');

  // 监听 S/O/D 变化以实时计算 RPN
  const severity = useWatch({ control, name: 'severity' });
  const occurrence = useWatch({ control, name: 'occurrence' });
  const detection = useWatch({ control, name: 'detection' });

  useEffect(() => {
      const s = Number(severity) || 1;
      const o = Number(occurrence) || 1;
      const d = Number(detection) || 1;
      setValue('rpn', s * o * d);
  }, [severity, occurrence, detection, setValue]);

  useEffect(() => {
    if (isOpen) {
        if (initialData) {
            reset(initialData);
        } else {
            reset({
                id: safeUUID(),
                serialNumber: nextSerial || 0,
                orderNumber: '',
                project: defaultProject || '',
                item: '',
                failureMode: '',
                effect: '',
                severity: 1,
                cause: '',
                occurrence: 1,
                detection: 1,
                rpn: 1, 
                preventionControl: '',
                detectionControl: '',
                recommendedAction: '',
                status: 'Open',
                createdAt: Date.now()
            });
        }
    }
  }, [isOpen, initialData, reset, nextSerial, defaultProject]);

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

  const handleArchive = async () => {
      const ok = await confirm({
          title: t('action.archive'),
          message: "Is this item resolved and project finished? Archiving will move it to historical view.",
          confirmText: t('action.archive')
      });
      if (ok) {
          // Manually trigger submit with updated status
          const data = control._formValues; 
          onSave({ ...data, status: 'Archived' } as DFMEARecord);
      }
  };

  const onSubmit = (data: DFMEARecord) => {
      if (isReadOnly) return;
      onSave(data);
  };

  const getRPNColor = (val: number = 0) => {
      if (val >= 100) return 'bg-red-50 text-red-600 border-red-200';
      if (val >= 40) return 'bg-amber-50 text-amber-700 border-amber-200';
      return 'bg-green-50 text-green-700 border-green-200';
  };

  if (!isOpen) return null;

  return (
    <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={initialData ? t('modal.dfmeaEdit') : t('modal.dfmeaNew')}
        subTitle={t('dfmea.subtitle')}
        icon={<BrainCircuit className="w-5 h-5 text-indigo-600" />}
        maxWidth="max-w-6xl"
        footer={
            <div className="flex justify-between items-center w-full">
                <div className="flex gap-2">
                    {initialData && !lockedByYear && canEdit && (
                        <button 
                            type="button" 
                            onClick={handleDelete} 
                            className="px-6 py-2 rounded-lg border border-red-200 bg-red-50 text-red-600 text-sm font-bold hover:bg-red-100 transition-all flex items-center gap-2"
                        >
                            <Trash2 className="w-4 h-4" /> {t('action.delete')}
                        </button>
                    )}
                    {initialData && !lockedByYear && canEdit && currentStatus === 'Closed' && (
                        <button 
                            type="button" 
                            onClick={handleArchive} 
                            className="px-6 py-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 text-sm font-bold hover:bg-slate-100 transition-all flex items-center gap-2"
                        >
                            <Archive className="w-4 h-4"/> {t('action.archive')}
                        </button>
                    )}
                </div>
                <div className="flex gap-3">
                    <button type="button" onClick={onClose} className="px-6 py-2 rounded-lg border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50 transition-all">{t('action.cancel')}</button>
                    {!isReadOnly && (
                        <button onClick={handleSubmit(onSubmit)} className="px-8 py-2 rounded-lg bg-slate-900 text-white text-sm font-bold flex items-center gap-2 shadow-lg hover:bg-slate-800 transition-all active:scale-95">
                            <Save className="w-4 h-4" /> {t('action.save')}
                        </button>
                    )}
                </div>
            </div>
        }
    >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {!canEdit && (
                <div className="mb-4 p-3 bg-amber-50 border border-amber-100 rounded-lg flex items-start gap-2 text-amber-700 text-sm">
                    <Lock className="w-4 h-4 mt-0.5 shrink-0" /> {t('modal.readOnly')}
                </div>
            )}
            
            {/* 1. 基础信息 */}
            <FormSection title={t('dfmea.headerInfo')} color="bg-slate-400">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase mb-1.5">{t('form.orderNo')}</label>
                        <input list="dfmea_orders" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500/20 outline-none" disabled={isReadOnly} {...register('orderNumber')} placeholder={t('action.search')} />
                        <datalist id="dfmea_orders">{availableOrders.map(o => <option key={o.orderNumber} value={o.orderNumber}>{o.productName}</option>)}</datalist>
                    </div>
                    <div className="md:col-span-1">
                        <label className="block text-[10px] font-black text-gray-400 uppercase mb-1.5">{t('form.projectName')} *</label>
                        <input {...register('project', { required: true })} className={`w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500/20 outline-none ${errors.project ? 'border-red-300 bg-red-50' : 'border-gray-200'}`} disabled={isReadOnly} />
                    </div>
                    <div className="md:col-span-1">
                        <label className="block text-[10px] font-black text-gray-400 uppercase mb-1.5">{t('form.item')} *</label>
                        <input {...register('item', { required: true })} className={`w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500/20 outline-none ${errors.item ? 'border-red-300 bg-red-50' : 'border-gray-200'}`} disabled={isReadOnly} placeholder={t('dfmea.phItem')} />
                    </div>
                    <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase mb-1.5">{t('common.status')}</label>
                        <select {...register('status')} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white" disabled={isReadOnly}>
                            <option value="Open">{t('status.open')}</option>
                            <option value="Closed">{t('status.closed')}</option>
                            <option value="Archived">{t('status.archived')}</option>
                        </select>
                    </div>
                </div>
            </FormSection>

            {/* 2. 失效分析与风险评估 */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-8 space-y-6">
                    <FormSection title={t('dfmea.failureAnalysis')} color="bg-red-500">
                        <div className="space-y-4">
                            <div>
                                <label className="block text-[10px] font-black text-gray-400 uppercase mb-1.5">{t('form.failureMode')} *</label>
                                <textarea {...register('failureMode', { required: true })} rows={2} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-red-500/10 outline-none" disabled={isReadOnly} placeholder={t('dfmea.phFailureMode')} />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-black text-gray-400 uppercase mb-1.5">{t('form.effect')}</label>
                                    <textarea {...register('effect')} rows={3} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-red-500/10 outline-none" disabled={isReadOnly} placeholder={t('dfmea.phEffect')} />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-gray-400 uppercase mb-1.5">{t('form.cause')}</label>
                                    <textarea {...register('cause')} rows={3} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-red-500/10 outline-none" disabled={isReadOnly} placeholder={t('dfmea.phCause')} />
                                </div>
                            </div>
                        </div>
                    </FormSection>

                    <FormSection title={t('dfmea.currentControls')} color="bg-blue-500">
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[10px] font-black text-gray-400 uppercase mb-1.5">{t('form.prevention')}</label>
                                <textarea {...register('preventionControl')} rows={3} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" disabled={isReadOnly} placeholder={t('dfmea.phPrevention')} />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-gray-400 uppercase mb-1.5">{t('form.currentDetection')}</label>
                                <textarea {...register('detectionControl')} rows={3} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" disabled={isReadOnly} placeholder={t('dfmea.phDetection')} />
                            </div>
                        </div>
                    </FormSection>
                </div>

                <div className="md:col-span-4 space-y-6">
                    <FormSection title={t('dfmea.riskAssessment')} color="bg-amber-500">
                        <div className="space-y-5">
                            <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                <div className="flex justify-between items-center mb-2">
                                    <label className="text-xs font-bold text-slate-600">{t('form.severity')} (S)</label>
                                    <span className="text-xs font-black text-indigo-600 bg-indigo-50 px-2 rounded">{severity}</span>
                                </div>
                                <input type="range" min="1" max="10" {...register('severity')} className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600" disabled={isReadOnly} />
                                <p className="text-[9px] text-slate-400 mt-2 italic">{t('dfmea.severityHelp')}</p>
                            </div>

                            <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                <div className="flex justify-between items-center mb-2">
                                    <label className="text-xs font-bold text-slate-600">{t('form.occurrence')} (O)</label>
                                    <span className="text-xs font-black text-indigo-600 bg-indigo-50 px-2 rounded">{occurrence}</span>
                                </div>
                                <input type="range" min="1" max="10" {...register('occurrence')} className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600" disabled={isReadOnly} />
                                <p className="text-[9px] text-slate-400 mt-2 italic">{t('dfmea.occurrenceHelp')}</p>
                            </div>

                            <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                <div className="flex justify-between items-center mb-2">
                                    <label className="text-xs font-bold text-slate-600">{t('form.detection')} (D)</label>
                                    <span className="text-xs font-black text-indigo-600 bg-indigo-50 px-2 rounded">{detection}</span>
                                </div>
                                <input type="range" min="1" max="10" {...register('detection')} className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600" disabled={isReadOnly} />
                                <p className="text-[9px] text-slate-400 mt-2 italic">{t('dfmea.detectionHelp')}</p>
                            </div>

                            <div className={`p-5 rounded-2xl border-2 flex flex-col items-center justify-center transition-all ${getRPNColor(severity * occurrence * detection)} shadow-sm`}>
                                <div className="text-[10px] font-black uppercase tracking-widest opacity-60 mb-1">{t('dfmea.currentRpn')}</div>
                                <div className="text-4xl font-black font-mono tracking-tighter">{severity * occurrence * detection}</div>
                                {severity * occurrence * detection >= 100 && (
                                    <div className="mt-2 flex items-center gap-1 text-[9px] font-black animate-pulse text-red-600">
                                        <AlertTriangle className="w-3 h-3" /> {t('dfmea.highRisk')}
                                    </div>
                                )}
                            </div>
                        </div>
                    </FormSection>
                </div>
            </div>

            {/* 3. 建议对策 */}
            <FormSection title={t('dfmea.recommendedActions')} color="bg-green-600">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="md:col-span-3">
                        <label className="block text-[10px] font-black text-gray-400 uppercase mb-1.5">{t('form.recommended')}</label>
                        <textarea {...register('recommendedAction')} rows={3} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-green-500/10 outline-none" disabled={isReadOnly} placeholder={t('dfmea.phRecommended')} />
                    </div>
                    <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase mb-1.5">{t('form.responsibility')}</label>
                        <input {...register('responsibility')} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500/20 outline-none" disabled={isReadOnly} />
                    </div>
                    <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase mb-1.5">{t('form.targetDate')}</label>
                        <input type="date" {...register('targetDate')} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500/20 outline-none" disabled={isReadOnly} />
                    </div>
                </div>
            </FormSection>
        </form>
    </Modal>
  );
};
