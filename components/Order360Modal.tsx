
import React, { useState, useEffect, useMemo } from 'react';
import { dbService } from '../services/db';
import { QualityRecord, AfterSalesRecord, InspectionRecord, DFMEARecord, QualityPlan, Order } from '../types';
import { Modal } from './common/Modal';
import { TableContainer, Table, Thead, Tbody, Tr, Th, Td, TableEmpty } from './common/Table';
import { StatusBadge } from './common/StatusBadge';
import { Package, Wrench, LifeBuoy, ClipboardCheck, Layers, BrainCircuit, Calendar, AlertTriangle, Info, Clock, Loader2 } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { safeDate } from '../utils/dateUtils';
import { formatCurrency } from '../utils/format';

interface Order360ModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderNumber: string | null;
}

interface Order360Data {
  order: Order;
  engineering: QualityRecord[];
  afterSales: AfterSalesRecord[];
  inspection: InspectionRecord[];
  dfmea: DFMEARecord[];
  plans: QualityPlan[];
}

export const Order360Modal: React.FC<Order360ModalProps> = ({ isOpen, onClose, orderNumber }) => {
  const { t } = useLanguage();
  const [data, setData] = useState<Order360Data | null>(null);
  const [activeTab, setActiveTab] = useState('summary');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen && orderNumber) {
        setIsLoading(true);
        setData(null); 
        setActiveTab('summary');
        
        dbService.getOrder360(orderNumber).then(res => {
            const safeData: Order360Data = {
                order: res.order || { 
                    orderNumber: orderNumber,
                    customerName: 'Unknown',
                    productName: 'Unknown',
                    quantity: 0,
                    deliveryDate: '' 
                },
                engineering: Array.isArray(res.engineering) ? res.engineering : [],
                afterSales: Array.isArray(res.afterSales) ? res.afterSales : [],
                inspection: Array.isArray(res.inspection) ? res.inspection : [],
                dfmea: Array.isArray(res.dfmea) ? res.dfmea : [],
                plans: Array.isArray(res.plans) ? res.plans : []
            };
            setData(safeData);
        }).catch((err) => {
            console.error("Order 360 Fetch Error:", err);
        }).finally(() => {
            setIsLoading(false);
        });
    }
  }, [isOpen, orderNumber]);

  const calculateTotalLoss = useMemo(() => {
      if (!data) return 0;
      // 工程损失
      const engLoss = data.engineering.reduce((s, r) => s + (Number(r.lossAmount) || 0), 0);
      // 售后损失 (仅统计质量损失，不再叠加索赔金额，避免重复或定义冲突)
      const asLoss = data.afterSales.reduce((s, r) => s + (Number(r.qualityLoss) || 0), 0);
      return engLoss + asLoss;
  }, [data]);

  if (!isOpen || !orderNumber) return null;

  const tabs = [
      { id: 'summary', label: t('order360.summary'), icon: Info },
      { id: 'engineering', label: `${t('nav.engineering')} (${data?.engineering?.length || 0})`, icon: Wrench },
      { id: 'aftersales', label: `${t('nav.aftersales')} (${data?.afterSales?.length || 0})`, icon: LifeBuoy },
      { id: 'inspection', label: `${t('nav.inspection')} (${data?.inspection?.length || 0})`, icon: ClipboardCheck },
      { id: 'planning', label: `${t('nav.planning')} (${(data?.plans?.length || 0) + (data?.dfmea?.length || 0)})`, icon: Layers }
  ];

  const tabClass = (id: string) => `flex items-center gap-2 px-4 py-3 text-xs font-bold uppercase border-b-2 transition-all shrink-0 ${
      activeTab === id 
      ? 'border-slate-800 text-slate-800 bg-slate-50' 
      : 'border-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-50/50'
  }`;

  const KpiCard = ({ icon: Icon, label, value, color, subValue }: any) => (
      <div className={`p-4 rounded-2xl border flex items-center gap-4 transition-all shadow-sm ${color}`}>
          <div className="p-2.5 bg-white/80 backdrop-blur rounded-xl shadow-sm"><Icon className="w-5 h-5"/></div>
          <div className="flex-1 overflow-hidden">
              <div className="text-[10px] font-bold uppercase opacity-60 tracking-wider truncate">{label}</div>
              <div className="text-xl font-black truncate">{value}</div>
              {subValue && <div className="text-[9px] font-bold opacity-50 truncate">{subValue}</div>}
          </div>
      </div>
  );

  return (
    <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={t('order360.title')}
        subTitle={orderNumber}
        icon={<Package className="w-5 h-5 text-indigo-600" />}
        maxWidth="max-w-6xl"
        className="bg-slate-50"
    >
        {isLoading ? (
            <div className="p-32 flex flex-col items-center justify-center text-slate-400 gap-6">
                <Loader2 className="w-12 h-12 text-indigo-600 animate-spin" />
                <div className="flex flex-col items-center gap-2">
                    <span className="text-sm font-black uppercase tracking-[0.2em]">{t('order360.loading')}</span>
                    <span className="text-[10px] text-slate-400">{t('order360.scanning')}</span>
                </div>
            </div>
        ) : !data || !data.order ? (
            <div className="p-20 text-center flex flex-col items-center gap-4">
                <AlertTriangle className="w-12 h-12 text-red-400" />
                <span className="text-lg font-bold text-slate-500">{t('order360.notFound')}</span>
            </div>
        ) : (
            <div className="flex flex-col h-full overflow-hidden animate-in fade-in duration-500">
                {/* KPI Cards Row */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    <KpiCard icon={Wrench} label={t('nav.engineering')} value={data.engineering.length} color="bg-blue-50 text-blue-800 border-blue-100" subValue={data.engineering.filter(r=>r.status==='Open').length + ' ' + t('dashboard.open')} />
                    <KpiCard icon={LifeBuoy} label={t('nav.aftersales')} value={data.afterSales.length} color="bg-green-50 text-green-800 border-green-100" subValue={data.afterSales.filter(r=>r.claimStatus==='Open').length + ' ' + t('dashboard.open')} />
                    <KpiCard icon={ClipboardCheck} label={t('nav.inspection')} value={data.inspection.length} color="bg-orange-50 text-orange-800 border-orange-100" />
                    <KpiCard icon={AlertTriangle} label={t('order360.totalRisk')} value={`¥${formatCurrency(calculateTotalLoss)}`} color="bg-rose-50 text-rose-800 border-rose-100" />
                </div>

                {/* Tabs Bar - Fixed Black Strip by ensuring standard margins/z-index */}
                <div className="border-b border-gray-200 flex gap-1 mb-4 overflow-x-auto bg-white shadow-sm sticky top-0 z-20">
                    {tabs.map(tab => (
                        <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={tabClass(tab.id)}>
                            <tab.icon className={`w-4 h-4 ${activeTab === tab.id ? 'text-indigo-600' : 'text-slate-400'}`} />
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Content Area */}
                <div className="min-h-[450px] max-h-[60vh] overflow-y-auto pr-2 scrollbar-thin pb-6">
                    {activeTab === 'summary' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-1">
                            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-fit">
                                <h3 className="font-black text-slate-800 mb-4 flex items-center gap-2 uppercase tracking-tighter"><Package className="w-5 h-5 text-indigo-500"/> {t('order360.details')}</h3>
                                <div className="space-y-4">
                                    {[
                                        { label: t('form.orderNo'), value: data.order.orderNumber, mono: true },
                                        { label: t('form.customer'), value: data.order.customerName },
                                        { label: t('form.product'), value: data.order.productName },
                                        { label: t('form.qty'), value: data.order.quantity, bold: true },
                                        { label: t('form.delivery'), value: safeDate(data.order.deliveryDate), mono: true }
                                    ].map((item, i) => (
                                        <div key={i} className="flex justify-between items-center py-2 border-b border-slate-50 last:border-0">
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{item.label}</span>
                                            <span className={`text-sm ${item.mono ? 'font-mono' : ''} ${item.bold ? 'font-black text-indigo-600' : 'font-medium text-slate-700'}`}>{item.value}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            
                            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                                <h3 className="font-black text-slate-800 mb-4 flex items-center gap-2 uppercase tracking-tighter"><Clock className="w-5 h-5 text-indigo-500"/> {t('order360.timeline')}</h3>
                                <div className="space-y-6 pl-4 border-l-2 border-slate-100 py-2">
                                    {[...data.engineering.map(r=>({...r, _type: 'ENG'})), ...data.afterSales.map(r=>({...r, _type: 'AS'}))]
                                        .sort((a: any, b: any) => {
                                            const dateA = a.date || a.occurDate || a.createdAt;
                                            const dateB = b.date || b.occurDate || b.createdAt;
                                            return new Date(dateB).getTime() - new Date(dateA).getTime();
                                        })
                                        .slice(0, 15)
                                        .map((r: any, i) => (
                                            <div key={i} className="relative">
                                                <div className={`absolute -left-[22px] top-1.5 w-3 h-3 rounded-full border-2 border-white shadow-sm ${r._type === 'ENG' ? 'bg-blue-500' : 'bg-green-500'}`}></div>
                                                <div className="text-[10px] font-mono text-slate-400 mb-0.5">{safeDate(r.date || r.occurDate)}</div>
                                                <div className="flex flex-col">
                                                    <span className={`text-[9px] font-black uppercase mb-1 px-1.5 py-0.5 rounded w-fit ${r._type === 'ENG' ? 'bg-blue-50 text-blue-600' : 'bg-green-50 text-green-600'}`}>
                                                        {r._type === 'ENG' ? t('order360.engIssue') : t('order360.claim')}
                                                    </span>
                                                    <span className="text-xs font-bold text-slate-800 line-clamp-1">{r.partName || r.issueDescription}</span>
                                                    <span className="text-[10px] text-slate-500 line-clamp-2 mt-0.5 italic leading-relaxed">{r.description || r.actualSolution}</span>
                                                </div>
                                            </div>
                                        ))
                                    }
                                    {(data.engineering.length === 0 && data.afterSales.length === 0) && <div className="text-sm text-slate-400 italic py-10 text-center">{t('order360.noActivity')}</div>}
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'engineering' && (
                        <TableContainer className="rounded-2xl border-slate-200">
                            <Table>
                                <Thead><tr><Th>{t('table.date')}</Th><Th>{t('table.part')}</Th><Th>{t('table.desc')}</Th><Th className="text-center">{t('table.loss')}</Th><Th className="text-center">{t('table.status')}</Th></tr></Thead>
                                <Tbody>
                                    {data.engineering.length === 0 ? <TableEmpty colSpan={5} /> : data.engineering.map(r => (
                                        <Tr key={r.id}>
                                            <Td className="font-mono">{safeDate(r.date)}</Td>
                                            <Td className="font-bold text-slate-800">{r.partName}</Td>
                                            <Td className="max-w-md truncate" title={r.description}>{r.description}</Td>
                                            <Td className="text-center font-mono font-bold text-rose-600">¥{formatCurrency(r.lossAmount)}</Td>
                                            <Td className="text-center"><StatusBadge status={r.status}/></Td>
                                        </Tr>
                                    ))}
                                </Tbody>
                            </Table>
                        </TableContainer>
                    )}

                    {activeTab === 'aftersales' && (
                        <TableContainer className="rounded-2xl border-slate-200">
                            <Table>
                                <Thead><tr><Th>{t('table.date')}</Th><Th>{t('form.issue')}</Th><Th className="text-center">{t('table.loss')}</Th><Th className="text-center">{t('table.claimAmount')}</Th><Th className="text-center">{t('table.status')}</Th></tr></Thead>
                                <Tbody>
                                    {data.afterSales.length === 0 ? <TableEmpty colSpan={5} /> : data.afterSales.map(r => (
                                        <Tr key={r.id}>
                                            <Td className="font-mono">{safeDate(r.occurDate)}</Td>
                                            <Td className="font-bold text-slate-800 truncate max-w-xs">{r.issueDescription}</Td>
                                            <Td className="text-center font-mono font-bold">¥{formatCurrency(r.qualityLoss)}</Td>
                                            <Td className="text-center font-mono font-bold text-orange-600">¥{formatCurrency(r.actualClaim)}</Td>
                                            <Td className="text-center"><StatusBadge status={r.claimStatus}/></Td>
                                        </Tr>
                                    ))}
                                </Tbody>
                            </Table>
                        </TableContainer>
                    )}

                    {activeTab === 'inspection' && (
                        <TableContainer className="rounded-2xl border-slate-200">
                            <Table>
                                <Thead><tr><Th>{t('table.date')}</Th><Th>{t('table.type')}</Th><Th>{t('table.item')}</Th><Th className="text-center">{t('table.result')}</Th><Th className="text-center">{t('table.docs')}</Th></tr></Thead>
                                <Tbody>
                                    {data.inspection.length === 0 ? <TableEmpty colSpan={5} /> : data.inspection.map(r => (
                                        <Tr key={r.id}>
                                            <Td className="font-mono">{safeDate(r.date)}</Td>
                                            <Td><span className="text-[9px] font-black px-2 py-0.5 rounded border bg-slate-50 uppercase tracking-tighter">{t(`inspection.${r.category.toLowerCase()}`)}</span></Td>
                                            <Td className="font-medium text-slate-700">{r.category === 'Incoming' ? r.itemName : r.partName || r.processName}</Td>
                                            <Td className="text-center"><StatusBadge status={r.result}/></Td>
                                            <Td className="text-center"><StatusBadge status={r.docStatus}/></Td>
                                        </Tr>
                                    ))}
                                </Tbody>
                            </Table>
                        </TableContainer>
                    )}

                    {activeTab === 'planning' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-1">
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-fit">
                                <div className="bg-slate-50 px-5 py-3 border-b border-slate-100 flex items-center justify-between">
                                    <h4 className="font-black text-xs uppercase tracking-tighter flex items-center gap-2"><Layers className="w-4 h-4 text-slate-500"/> {t('planning.controlPlans')}</h4>
                                    <span className="text-[10px] font-mono text-slate-400">{data.plans.length}</span>
                                </div>
                                <div className="divide-y divide-slate-50">
                                    {data.plans.length === 0 ? <div className="p-10 text-center text-xs text-slate-400 italic">{t('planning.noPlans')}</div> : 
                                        data.plans.map(p => (
                                            <div key={p.id} className="p-4 flex justify-between items-center group hover:bg-slate-50 transition-colors">
                                                <div className="flex flex-col">
                                                    <span className="text-xs font-bold text-slate-800">{p.projectName}</span>
                                                    <span className="text-[9px] text-slate-400">By: {p.preparedBy}</span>
                                                </div>
                                                <StatusBadge status={p.planStatus}/>
                                            </div>
                                        ))
                                    }
                                </div>
                            </div>
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-fit">
                                <div className="bg-slate-50 px-5 py-3 border-b border-slate-100 flex items-center justify-between">
                                    <h4 className="font-black text-xs uppercase tracking-tighter flex items-center gap-2"><BrainCircuit className="w-4 h-4 text-slate-500"/> {t('planning.dfmea')}</h4>
                                    <span className="text-[10px] font-mono text-slate-400">{data.dfmea.length}</span>
                                </div>
                                <div className="divide-y divide-slate-50">
                                    {data.dfmea.length === 0 ? <div className="p-10 text-center text-xs text-slate-400 italic">No DFMEA Records</div> : 
                                        data.dfmea.map(d => (
                                            <div key={d.id} className="p-4 flex justify-between items-center group hover:bg-slate-50 transition-colors">
                                                <div className="flex flex-col">
                                                    <span className="text-xs font-bold text-slate-800">{d.item}</span>
                                                    <span className="text-[9px] text-red-500 font-mono italic">{d.failureMode}</span>
                                                </div>
                                                <div className={`px-2 py-0.5 rounded text-[10px] font-black ${d.rpn >= 100 ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-500'}`}>RPN: {d.rpn}</div>
                                            </div>
                                        ))
                                    }
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        )}
    </Modal>
  );
};
