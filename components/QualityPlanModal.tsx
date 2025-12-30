
import React, { useState, useEffect, useMemo } from 'react';
import { QualityPlan, Order, User, PlanDocument, ITPItem, hasPermission, InspectionRecord, isLockedByYear } from '../types';
import { dbService, safeUUID } from '../services/db';
import { X, Save, Trash2, FileText, CheckSquare, Layers, Plus, FileCheck, Activity, CheckCircle2, XCircle, Truck, AlertCircle, Lock, RotateCcw, Archive, Printer } from 'lucide-react';
import { Modal } from './common/Modal'; // Use Common Modal
import { useLanguage } from '../contexts/LanguageContext';
import { useConfirm } from '../contexts/ConfirmContext';
import { TableContainer, Table, Thead, Tbody, Tr, Th, Td, TableEmpty } from './common/Table';
import { StatusBadge } from './common/StatusBadge';

interface QualityPlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (plan: QualityPlan) => void;
  onDelete: (id: string) => void;
  initialData: QualityPlan | null;
  currentUser: User | null;
}

// Helper Input for ITP Table
const TableInput = ({ value, onChange, align = 'left', placeholder = '', disabled = false }: any) => (
    <input 
        type="text" value={value || ''} onChange={(e) => onChange(e.target.value)} 
        className={`w-full h-full bg-transparent px-2 py-1.5 outline-none focus:bg-blue-50 focus:ring-1 focus:ring-blue-300 text-xs text-slate-700 text-${align}`}
        placeholder={placeholder} disabled={disabled}
    />
);

export const QualityPlanModal: React.FC<QualityPlanModalProps> = ({ isOpen, onClose, onSave, onDelete, initialData, currentUser }) => {
  const { t } = useLanguage();
  const { confirm } = useConfirm();
  const [formData, setFormData] = useState<Partial<QualityPlan>>({});
  const [availableOrders, setAvailableOrders] = useState<Order[]>([]);
  const [activeTab, setActiveTab] = useState<'info' | 'docs' | 'itp' | 'asbuilt'>('info');
  const [newDocName, setNewDocName] = useState('');
  const [newDocType, setNewDocType] = useState<'Drawing'|'Agreement'|'Spec'>('Drawing');
  const [newDocDate, setNewDocDate] = useState(new Date().toISOString().split('T')[0]);
  const [allInspectionRecords, setAllInspectionRecords] = useState<InspectionRecord[]>([]);

  const canEdit = hasPermission(currentUser, 'edit_planning');
  
  // Lock Check
  const lockedByYear = isLockedByYear(initialData?.createdAt, currentUser);
  const isReadOnly = !canEdit || lockedByYear;

  useEffect(() => {
    if (isOpen) {
        dbService.getAllOrders().then(setAvailableOrders);
        dbService.getAllInspectionRecords().then(setAllInspectionRecords);
        if (initialData) setFormData(JSON.parse(JSON.stringify(initialData)));
        else setFormData({ id: safeUUID(), orderNumber: '', documents: [], itpItems: [], planStatus: 'Draft', preparedBy: currentUser?.username || '', createdAt: Date.now() });
        setActiveTab('info');
    }
  }, [isOpen, initialData, currentUser?.username]);

  // Filter Manufacturing records
  const manufacturingRecords = useMemo(() => {
      if (!formData.orderNumber) return [];
      return allInspectionRecords.filter(r => 
          r.orderNumber === formData.orderNumber && 
          r.category === 'Manufacturing'
      ).sort((a,b) => b.date.localeCompare(a.date));
  }, [allInspectionRecords, formData.orderNumber]);

  // Filter Incoming records
  const incomingRecords = useMemo(() => {
      if (!formData.orderNumber) return [];
      return allInspectionRecords.filter(r => 
          r.orderNumber === formData.orderNumber && 
          r.category === 'Incoming'
      ).sort((a,b) => b.date.localeCompare(a.date));
  }, [allInspectionRecords, formData.orderNumber]);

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
      if (!initialData) return;
      const ok = await confirm({
          title: t('action.archive'),
          message: "Is this project finished? Archiving will move it to the historical view.",
          confirmText: t('action.archive')
      });
      if (ok) {
          onSave({ ...formData, planStatus: 'Archived', updatedAt: Date.now() } as QualityPlan);
      }
  };

  const handleSubmit = (e: React.FormEvent) => { e.preventDefault(); if (!isReadOnly) onSave({ ...formData, updatedAt: Date.now() } as QualityPlan); };
  
  // Doc Helpers
  const addDocument = () => { if (!newDocName.trim()) return; setFormData(p => ({...p, documents: [...(p.documents||[]), { id: safeUUID(), name: newDocName, type: newDocType, uploadDate: newDocDate, status: 'Pending' }]})); setNewDocName(''); };
  
  const removeDocument = (idx: number) => {
      setFormData(p => ({...p, documents: p.documents?.filter((_, i) => i !== idx)}));
  };

  // ITP Helpers
  const addItpRow = () => setFormData(p => ({...p, itpItems: [...(p.itpItems||[]), { 
      id: safeUUID(), 
      item: '', category: '', ratio: '', method: '', timing: '', acceptanceCriteria: '', 
      outputDoc: '', pointTolian: 'H', pointQA: 'W', pointClient: 'W', owner: '', 
      status: 'Pending', scope: '' // scope kept for legacy or internal use
  } as ITPItem]}));

  const updateItp = (idx: number, field: keyof ITPItem, val: string) => setFormData(p => { const arr = [...(p.itpItems||[])]; arr[idx] = {...arr[idx], [field]: val}; return {...p, itpItems: arr}; });
  const toggleItp = (idx: number) => setFormData(p => { const arr = [...(p.itpItems||[])]; arr[idx].status = arr[idx].status === 'Completed' ? 'Pending' : 'Completed'; return {...p, itpItems: arr}; });
  const removeItp = (idx: number) => setFormData(p => ({...p, itpItems: p.itpItems?.filter((_, i) => i !== idx)}));

  const handlePrint = () => {
      window.print();
  };

  const tabClass = (t: string) => `px-4 py-2 text-sm font-medium border-b-2 transition ${activeTab === t ? 'border-slate-800 text-slate-800' : 'border-transparent text-slate-500 hover:text-slate-700'}`;
  const mfgProgress = manufacturingRecords.length > 0 ? Math.round((manufacturingRecords.filter(r => r.qualityRecordFilled).length / manufacturingRecords.length) * 100) : 0;

  if (!isOpen) return null;

  return (
    <>
    <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={initialData ? t('modal.planEdit') : t('modal.planNew')}
        subTitle={t('planning.subtitle')}
        icon={<Layers className="w-5 h-5 text-slate-700" />}
        maxWidth="max-w-[90vw]" 
        className="print:hidden"
        footer={
            <div className="flex justify-between items-center w-full">
                <div className="flex gap-2">
                    {initialData && !lockedByYear && canEdit && (
                        <button 
                            type="button" 
                            onClick={handleDelete} 
                            className="px-6 py-2 rounded-lg border border-red-200 bg-red-50 text-red-600 text-sm font-bold hover:bg-red-100 transition-all"
                        >
                            {t('action.delete')}
                        </button>
                    )}
                    {initialData && !lockedByYear && canEdit && formData.planStatus === 'Completed' && (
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
                    {activeTab === 'itp' && (
                        <button type="button" onClick={handlePrint} className="px-4 py-2 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-sm hover:bg-indigo-100 flex items-center gap-2">
                            <Printer className="w-4 h-4"/> {t('planning.printItp')}
                        </button>
                    )}
                    <button onClick={onClose} className="px-6 py-2 rounded-lg border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50 transition-all">{t('action.cancel')}</button>
                    {!isReadOnly && <button onClick={handleSubmit} className="px-8 py-2 rounded-lg bg-slate-900 text-white text-sm font-bold flex items-center gap-2 shadow-sm hover:bg-slate-800 transition-all"><Save className="w-4 h-4"/> {t('action.save')}</button>}
                </div>
            </div>
        }
    >
        {lockedByYear && (
            <div className="mb-4 mx-6 mt-4 p-3 bg-slate-100 border border-slate-200 rounded-lg flex items-start gap-2 text-slate-600 text-sm">
                <Lock className="w-4 h-4 mt-0.5 shrink-0" /> {t('msg.historicalLocked')}
            </div>
        )}

        <div className="border-b border-gray-100 flex gap-2 overflow-x-auto mb-6 px-6 pt-2">
            <button type="button" onClick={() => setActiveTab('info')} className={tabClass('info')}>{t('form.planGeneral')}</button>
            <button type="button" onClick={() => setActiveTab('docs')} className={tabClass('docs')}>{t('form.planDocs')}</button>
            <button type="button" onClick={() => setActiveTab('itp')} className={tabClass('itp')}>{t('form.planItp')}</button>
            <button type="button" onClick={() => setActiveTab('asbuilt')} className={tabClass('asbuilt')}>{t('form.planAsBuilt')}</button>
        </div>

        <div className="px-6 pb-6">
            {/* General Info Tab */}
            {activeTab === 'info' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 p-6 rounded-xl border border-slate-200">
                    <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1">{t('form.orderNo')}</label>
                        <input type="text" value={formData.orderNumber || ''} onChange={(e) => {
                            const o = availableOrders.find(x => x.orderNumber === e.target.value);
                            setFormData(p => ({...p, orderNumber: e.target.value, projectName: o?.productName, customer: o?.customerName}));
                        }} list="qp_orders" className="w-full border rounded px-3 py-2 text-sm" placeholder={t('action.search')} disabled={isReadOnly}/>
                        <datalist id="qp_orders">{availableOrders.map(o => <option key={o.orderNumber} value={o.orderNumber}>{o.productName}</option>)}</datalist>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1">{t('common.status')}</label>
                        <select value={formData.planStatus} onChange={(e) => setFormData(p => ({...p, planStatus: e.target.value as any}))} className="w-full border rounded px-3 py-2 text-sm" disabled={isReadOnly}>
                            <option value="Draft">{t('status.draft')}</option>
                            <option value="Active">{t('status.active')}</option>
                            <option value="Completed">{t('status.completed')}</option>
                            <option value="Archived">{t('status.archived')}</option>
                        </select>
                    </div>
                    <div><label className="block text-xs font-bold text-slate-500 mb-1">{t('form.customer')}</label><input value={formData.customer||''} readOnly className="w-full border bg-slate-100 rounded px-3 py-2 text-sm text-slate-600"/></div>
                    <div><label className="block text-xs font-bold text-slate-500 mb-1">{t('form.projectName')}</label><input value={formData.projectName||''} readOnly className="w-full border bg-slate-100 rounded px-3 py-2 text-sm text-slate-600"/></div>
                </div>
            )}

            {/* Documentation Tab */}
            {activeTab === 'docs' && (
                <div className="space-y-4">
                    {!isReadOnly && (
                        <div className="flex gap-2 mb-4 bg-slate-50 p-3 rounded-lg border border-slate-100 items-end">
                            <div className="flex-1">
                                <label className="text-[10px] font-bold text-slate-400 block mb-1">{t('planning.docName')}</label>
                                <input type="text" value={newDocName} onChange={e => setNewDocName(e.target.value)} className="w-full border rounded px-2 py-1.5 text-sm" placeholder="e.g. GA Drawing"/>
                            </div>
                            <div className="w-32">
                                <label className="text-[10px] font-bold text-slate-400 block mb-1">{t('table.type')}</label>
                                <select value={newDocType} onChange={e => setNewDocType(e.target.value as any)} className="w-full border rounded px-2 py-1.5 text-sm">
                                    <option value="Drawing">{t('planning.docType.Drawing')}</option>
                                    <option value="Agreement">{t('planning.docType.Agreement')}</option>
                                    <option value="Spec">{t('planning.docType.Spec')}</option>
                                </select>
                            </div>
                            <div className="w-36">
                                <label className="text-[10px] font-bold text-slate-400 block mb-1">{t('form.date')}</label>
                                <input type="date" value={newDocDate} onChange={e => setNewDocDate(e.target.value)} className="w-full border rounded px-2 py-1.5 text-sm"/>
                            </div>
                            <button onClick={addDocument} className="px-3 py-1.5 bg-slate-800 text-white rounded-lg text-sm font-bold hover:bg-slate-900 h-[34px]"><Plus className="w-4 h-4"/></button>
                        </div>
                    )}
                    <TableContainer className="h-[300px]">
                        <Table>
                            <Thead><tr><Th>{t('planning.docName')}</Th><Th>{t('table.type')}</Th><Th>{t('form.date')}</Th><Th>{t('table.status')}</Th>{!isReadOnly && <Th className="text-right">{t('common.actions')}</Th>}</tr></Thead>
                            <Tbody>
                                {formData.documents?.map((doc, idx) => (
                                    <Tr key={doc.id}>
                                        <Td className="font-bold text-slate-700">{doc.name}</Td>
                                        <Td>{t(`planning.docType.${doc.type}`)}</Td>
                                        <Td className="font-mono text-slate-500">{doc.uploadDate}</Td>
                                        <Td><StatusBadge status={doc.status}/></Td>
                                        {!isReadOnly && (
                                            <Td className="text-right">
                                                <button onClick={() => removeDocument(idx)} className="text-red-400 hover:bg-red-50 p-1.5 rounded"><Trash2 className="w-4 h-4"/></button>
                                            </Td>
                                        )}
                                    </Tr>
                                ))}
                                {(!formData.documents || formData.documents.length === 0) && <TableEmpty colSpan={5}/>}
                            </Tbody>
                        </Table>
                    </TableContainer>
                </div>
            )}

            {/* ITP Tab - Extended Columns */}
            {activeTab === 'itp' && (
                <div className="space-y-4">
                    {!isReadOnly && <div className="flex justify-end"><button onClick={addItpRow} className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-bold hover:bg-indigo-100"><Plus className="w-3.5 h-3.5"/> {t('action.addRow')}</button></div>}
                    <TableContainer className="h-[500px]">
                        {/* Minimum width ensured for horizontal scroll */}
                        <Table className="min-w-[1300px]"> 
                            <Thead>
                                <tr>
                                    <Th className="w-32">{t('planning.itpItem')}</Th>
                                    <Th className="w-48">{t('planning.itpContent')}</Th>
                                    <Th className="w-24">{t('planning.itpRatio')}</Th>
                                    <Th className="w-32">{t('planning.itpMethod')}</Th>
                                    <Th className="w-24">{t('planning.itpTiming')}</Th>
                                    <Th className="w-48">{t('planning.itpCriteria')}</Th>
                                    <Th className="w-32">{t('planning.itpOutput')}</Th>
                                    <Th className="w-20 text-center">{t('planning.itpPointTolian')}</Th>
                                    <Th className="w-20 text-center">{t('planning.itpPointQA')}</Th>
                                    <Th className="w-20 text-center">{t('planning.itpPointClient')}</Th>
                                    <Th className="w-24">{t('planning.itpOwner')}</Th>
                                    <Th className="w-24 text-center">{t('table.status')}</Th>
                                    {!isReadOnly && <Th className="w-16 text-right">{t('common.actions')}</Th>}
                                </tr>
                            </Thead>
                            <Tbody>
                                {formData.itpItems?.map((itp, idx) => (
                                    <Tr key={itp.id}>
                                        <Td className="p-0"><TableInput value={itp.item} onChange={(v: string) => updateItp(idx, 'item', v)} placeholder="" disabled={isReadOnly}/></Td>
                                        <Td className="p-0"><TableInput value={itp.category} onChange={(v: string) => updateItp(idx, 'category', v)} placeholder="" disabled={isReadOnly}/></Td>
                                        <Td className="p-0"><TableInput value={itp.ratio} onChange={(v: string) => updateItp(idx, 'ratio', v)} placeholder="" disabled={isReadOnly}/></Td>
                                        <Td className="p-0"><TableInput value={itp.method} onChange={(v: string) => updateItp(idx, 'method', v)} placeholder="" disabled={isReadOnly}/></Td>
                                        <Td className="p-0"><TableInput value={itp.timing} onChange={(v: string) => updateItp(idx, 'timing', v)} placeholder="" disabled={isReadOnly}/></Td>
                                        <Td className="p-0"><TableInput value={itp.acceptanceCriteria} onChange={(v: string) => updateItp(idx, 'acceptanceCriteria', v)} placeholder="" disabled={isReadOnly}/></Td>
                                        <Td className="p-0"><TableInput value={itp.outputDoc} onChange={(v: string) => updateItp(idx, 'outputDoc', v)} placeholder="" disabled={isReadOnly}/></Td>
                                        <Td className="p-0"><TableInput value={itp.pointTolian} onChange={(v: string) => updateItp(idx, 'pointTolian', v)} align="center" placeholder="H/W/R" disabled={isReadOnly}/></Td>
                                        <Td className="p-0"><TableInput value={itp.pointQA} onChange={(v: string) => updateItp(idx, 'pointQA', v)} align="center" placeholder="H/W/R" disabled={isReadOnly}/></Td>
                                        <Td className="p-0"><TableInput value={itp.pointClient} onChange={(v: string) => updateItp(idx, 'pointClient', v)} align="center" placeholder="H/W/R" disabled={isReadOnly}/></Td>
                                        <Td className="p-0"><TableInput value={itp.owner} onChange={(v: string) => updateItp(idx, 'owner', v)} placeholder="" disabled={isReadOnly}/></Td>
                                        <Td className="text-center cursor-pointer select-none" onClick={() => !isReadOnly && toggleItp(idx)}>
                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${itp.status === 'Completed' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>{itp.status === 'Completed' ? t('status.completed') : t('status.pending')}</span>
                                        </Td>
                                        {!isReadOnly && (
                                            <Td className="text-right">
                                                <button onClick={() => removeItp(idx)} className="text-red-400 hover:bg-red-50 p-1.5 rounded"><Trash2 className="w-3.5 h-3.5"/></button>
                                            </Td>
                                        )}
                                    </Tr>
                                ))}
                                {(!formData.itpItems || formData.itpItems.length === 0) && <TableEmpty colSpan={13}/>}
                            </Tbody>
                        </Table>
                    </TableContainer>
                </div>
            )}

            {/* As-Built Tab */}
            {activeTab === 'asbuilt' && (
                <div className="space-y-6">
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="font-bold text-slate-700 flex items-center gap-2 text-sm"><FileCheck className="w-4 h-4 text-blue-500"/> {t('planning.mfgRecords')}</h3>
                            <div className="flex items-center gap-2 bg-white px-3 py-1 rounded-full border border-slate-200 shadow-sm">
                                <Activity className="w-3.5 h-3.5 text-blue-500"/>
                                <span className="text-xs font-bold text-slate-600">{t('planning.mfgCompletion')}: {mfgProgress}%</span>
                            </div>
                        </div>
                        <div className="max-h-[200px] overflow-y-auto scrollbar-thin bg-white rounded-lg border border-slate-200">
                            <table className="w-full text-left border-collapse">
                                <thead className="bg-slate-50 sticky top-0 z-10">
                                    <tr><th className="p-2 text-[10px] font-bold text-slate-500">{t('table.date')}</th><th className="p-2 text-[10px] font-bold text-slate-500">{t('table.process')}</th><th className="p-2 text-[10px] font-bold text-slate-500">{t('table.part')}</th><th className="p-2 text-[10px] font-bold text-slate-500 text-center">{t('table.result')}</th><th className="p-2 text-[10px] font-bold text-slate-500 text-center">{t('form.qualityRecordFilled')}</th></tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {manufacturingRecords.length === 0 ? <tr><td colSpan={5} className="p-4 text-center text-xs text-slate-400 italic">{t('planning.noMfgRecords')}</td></tr> :
                                        manufacturingRecords.map(r => (
                                            <tr key={r.id} className="hover:bg-slate-50">
                                                <td className="p-2 text-xs font-mono text-slate-500">{r.date}</td>
                                                <td className="p-2 text-xs font-bold text-slate-700">{r.processName}</td>
                                                <td className="p-2 text-xs text-slate-600">{r.partName}</td>
                                                <td className="p-2 text-center">{r.result === 'Pass' ? <CheckCircle2 className="w-4 h-4 text-green-500 mx-auto"/> : <XCircle className="w-4 h-4 text-red-500 mx-auto"/>}</td>
                                                <td className="p-2 text-center">
                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${r.qualityRecordFilled ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                                                        {r.qualityRecordFilled ? t('planning.filled') : t('planning.missing')}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))
                                    }
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                        <h3 className="font-bold text-slate-700 flex items-center gap-2 text-sm mb-4"><Truck className="w-4 h-4 text-orange-500"/> {t('planning.incomingDocs')}</h3>
                        <div className="max-h-[200px] overflow-y-auto scrollbar-thin bg-white rounded-lg border border-slate-200">
                            <table className="w-full text-left border-collapse">
                                <thead className="bg-slate-50 sticky top-0 z-10">
                                    <tr><th className="p-2 text-[10px] font-bold text-slate-500">{t('table.date')}</th><th className="p-2 text-[10px] font-bold text-slate-500">{t('table.supplier')}</th><th className="p-2 text-[10px] font-bold text-slate-500">{t('table.item')}</th><th className="p-2 text-[10px] font-bold text-slate-500 text-center">{t('table.result')}</th><th className="p-2 text-[10px] font-bold text-slate-500 text-center">{t('form.docStatus')}</th></tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {incomingRecords.length === 0 ? <tr><td colSpan={5} className="p-4 text-center text-xs text-slate-400 italic">{t('planning.noIncRecords')}</td></tr> :
                                        incomingRecords.map(r => (
                                            <tr key={r.id} className="hover:bg-slate-50">
                                                <td className="p-2 text-xs font-mono text-slate-500">{r.date}</td>
                                                <td className="p-2 text-xs font-bold text-slate-700">{r.supplierName}</td>
                                                <td className="p-2 text-xs text-slate-600">{r.itemName}</td>
                                                <td className="p-2 text-center">{r.result === 'Pass' ? <CheckCircle2 className="w-4 h-4 text-green-500 mx-auto"/> : <XCircle className="w-4 h-4 text-red-500 mx-auto"/>}</td>
                                                <td className="p-2 text-center"><StatusBadge status={r.docStatus || 'Missing'}/></td>
                                            </tr>
                                        ))
                                    }
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    </Modal>

    {/* Printable ITP Section (Only visible when printing) */}
    <div className="hidden print:block fixed inset-0 z-[9999] bg-white text-black p-0 m-0 overflow-visible">
        <PrintableITP formData={formData} />
    </div>
    <style>{`
      @media print {
        body > div:not(.print:block) { display: none !important; }
        @page { size: landscape; margin: 5mm; }
        .no-print { display: none !important; }
      }
    `}</style>
    </>
  );
};

const PrintableITP: React.FC<{ formData: Partial<QualityPlan> }> = ({ formData }) => {
    const { t } = useLanguage();
    const currentDate = new Date().toISOString().split('T')[0].replace(/-/g, '.');
    const refNo = formData.orderNumber ? `${formData.orderNumber.replace(/[^a-zA-Z0-9]/g, '').slice(-4)}ITP-01` : 'ITP-01';

    return (
        <div className="w-full h-full flex flex-col font-sans">
            {/* Cover Page */}
            <div className="w-full h-[190mm] border-2 border-black relative mb-8 page-break-after-always flex flex-col">
                {/* Header Grid */}
                <div className="grid grid-cols-[150px_1fr_200px] border-b border-black">
                    {/* Logo Area */}
                    <div className="border-r border-black p-4 flex flex-col items-center justify-center">
                        <div className="w-16 h-16 rounded-full border-4 border-blue-600 flex items-center justify-center mb-1">
                            <span className="text-[8px] font-bold text-blue-600">TOLIAN</span>
                        </div>
                        <span className="text-[10px] font-bold text-blue-900">天业通联</span>
                    </div>
                    {/* Center Info */}
                    <div className="border-r border-black">
                        <div className="p-2 text-sm font-bold border-b border-black h-1/2 flex items-center">
                            Project: {formData.projectName || 'Unknown Project'}
                        </div>
                        <div className="p-2 text-sm font-bold h-1/2 flex items-center">
                            Project No: {formData.orderNumber}
                        </div>
                    </div>
                    {/* Right Info */}
                    <div className="text-xs">
                        <div className="p-1 border-b border-black flex justify-between"><span>Ref:</span> <span className="font-mono font-bold">{refNo}</span></div>
                        <div className="p-1 border-b border-black flex justify-between"><span>Page:</span> <span>1 of 9</span></div>
                        <div className="p-1 border-b border-black flex justify-between"><span>Rev:</span> <span>V01</span></div>
                        <div className="p-1 flex justify-between"><span>Date:</span> <span>{currentDate}</span></div>
                    </div>
                </div>

                {/* Company Name Bar */}
                <div className="border-b border-black p-2 text-center font-bold text-sm bg-slate-100 print:bg-gray-100">
                    Qinhuangdao Tianye Tolian Heavy Industry & Technology Co., Ltd.
                </div>

                {/* Title Section */}
                <div className="flex-1 flex flex-col items-center justify-center gap-8">
                    <h1 className="text-4xl font-bold text-blue-600">Quality Inspection and Test Plan</h1>
                    <h2 className="text-2xl font-bold text-slate-800">{formData.projectName || 'PROJECT NAME'}</h2>
                </div>

                {/* Footer Signature Table */}
                <div className="border-t border-black">
                    <div className="grid grid-cols-[50px_1fr_1fr_1fr_1fr_1fr_1fr] text-center text-xs">
                        {/* Header Row */}
                        <div className="border-r border-b border-black p-2 font-bold bg-slate-50">02</div>
                        <div className="border-r border-b border-black p-2"></div>
                        <div className="border-r border-b border-black p-2"></div>
                        <div className="border-r border-b border-black p-2"></div>
                        <div className="border-r border-b border-black p-2"></div>
                        <div className="border-r border-b border-black p-2"></div>
                        <div className="border-b border-black p-2"></div>

                        {/* Content Row */}
                        <div className="border-r border-b border-black p-2 font-bold bg-slate-50 h-16 flex items-center justify-center">01</div>
                        <div className="border-r border-b border-black p-2 flex flex-col justify-center">
                            <span>First published</span>
                            <span>首次出版</span>
                        </div>
                        <div className="border-r border-b border-black p-2 flex items-center justify-center font-bold">{formData.preparedBy}</div>
                        <div className="border-r border-b border-black p-2 flex items-center justify-center">{currentDate}</div>
                        <div className="border-r border-b border-black p-2 flex items-center justify-center"></div>
                        <div className="border-r border-b border-black p-2 flex items-center justify-center">{currentDate}</div>
                        <div className="border-b border-black p-2 flex items-center justify-center"></div>

                        {/* Label Row */}
                        <div className="border-r border-black p-1 font-bold bg-slate-50">Rev<br/>版本</div>
                        <div className="border-r border-black p-1 font-bold bg-slate-50">Explain<br/>说明</div>
                        <div className="border-r border-black p-1 font-bold bg-slate-50">Prepared by<br/>编制</div>
                        <div className="border-r border-black p-1 font-bold bg-slate-50">Date<br/>日期</div>
                        <div className="border-r border-black p-1 font-bold bg-slate-50">Reviewer<br/>审核</div>
                        <div className="border-r border-black p-1 font-bold bg-slate-50">Date<br/>日期</div>
                        <div className="border-black p-1 font-bold bg-slate-50">Approved by<br/>批准</div>
                    </div>
                </div>
            </div>

            {/* Page 2: Table */}
            <div className="w-full">
                <table className="w-full border-collapse border border-black text-xs">
                    <thead>
                        <tr className="bg-slate-100 print:bg-gray-100">
                            <th className="border border-black p-2">{t('planning.itpItem')}</th>
                            <th className="border border-black p-2">{t('planning.itpContent')}</th>
                            <th className="border border-black p-2 w-16">{t('planning.itpRatio')}</th>
                            <th className="border border-black p-2">{t('planning.itpMethod')}</th>
                            <th className="border border-black p-2">{t('planning.itpTiming')}</th>
                            <th className="border border-black p-2">{t('planning.itpCriteria')}</th>
                            <th className="border border-black p-2">{t('planning.itpOutput')}</th>
                            <th className="border border-black p-2 w-12 text-center">TOLIAN</th>
                            <th className="border border-black p-2 w-12 text-center">QA/QC</th>
                            <th className="border border-black p-2 w-12 text-center">Client</th>
                            <th className="border border-black p-2 w-20">{t('planning.itpOwner')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {formData.itpItems?.map((itp, idx) => (
                            <tr key={idx} className="break-inside-avoid">
                                <td className="border border-black p-2 font-bold">{itp.item}</td>
                                <td className="border border-black p-2">{itp.category}</td>
                                <td className="border border-black p-2 text-center">{itp.ratio}</td>
                                <td className="border border-black p-2">{itp.method}</td>
                                <td className="border border-black p-2">{itp.timing}</td>
                                <td className="border border-black p-2">{itp.acceptanceCriteria}</td>
                                <td className="border border-black p-2">{itp.outputDoc}</td>
                                <td className="border border-black p-2 text-center font-bold">{itp.pointTolian}</td>
                                <td className="border border-black p-2 text-center font-bold">{itp.pointQA}</td>
                                <td className="border border-black p-2 text-center font-bold">{itp.pointClient}</td>
                                <td className="border border-black p-2">{itp.owner}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};
