
import React, { useMemo } from 'react';
import { InspectionRecord } from '../types';
import { Activity, Factory, Truck, FileText, PieChart as PieIcon, BarChart3, Ship, Calendar } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

interface InspectionDashboardProps {
  records: InspectionRecord[];
}

const COLORS = ['#0D9488', '#F59E0B', '#3B82F6', '#EF4444', '#8B5CF6'];

export const InspectionDashboard: React.FC<InspectionDashboardProps> = ({ records }) => {
  const { t } = useLanguage();

  const stats = useMemo(() => {
    const total = records.length;
    const mfgRecords = records.filter(r => r.category === 'Manufacturing');
    const incRecords = records.filter(r => r.category === 'Incoming');
    const shipRecords = records.filter(r => r.category === 'Shipping');
    const todayStr = new Date().toISOString().split('T')[0];
    const todayCount = records.filter(r => r.date === todayStr).length;
    return { total, mfgCount: mfgRecords.length, incCount: incRecords.length, shipCount: shipRecords.length, todayCount, mfgRecords, incRecords };
  }, [records]);

  const processData = useMemo(() => {
    const counts: Record<string, number> = {};
    stats.mfgRecords.forEach(r => {
      const p = r.processName || 'Unknown';
      counts[p] = (counts[p] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value }));
  }, [stats.mfgRecords]);

  const docStatusData = useMemo(() => {
    const counts: Record<string, number> = {};
    stats.incRecords.forEach(r => {
        const status = r.docStatus || 'Unknown';
        counts[status] = (counts[status] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [stats.incRecords]);

  return (
    <div className="p-6 space-y-6 bg-slate-50/50 h-full overflow-y-auto">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm flex items-center gap-4">
                <div className="p-3 bg-blue-50 text-blue-600 rounded-xl"><Activity className="w-6 h-6" /></div>
                <div><p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{t('inspection.total')}</p><p className="text-2xl font-bold text-slate-800">{stats.total}</p></div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm flex items-center gap-4">
                <div className="p-3 bg-teal-50 text-teal-600 rounded-xl"><Factory className="w-6 h-6" /></div>
                <div><p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{t('inspection.mfg')}</p><p className="text-2xl font-bold text-slate-800">{stats.mfgCount}</p></div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm flex items-center gap-4">
                <div className="p-3 bg-orange-50 text-orange-600 rounded-xl"><Truck className="w-6 h-6" /></div>
                <div><p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{t('inspection.incoming')}</p><p className="text-2xl font-bold text-slate-800">{stats.incCount}</p></div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm flex items-center gap-4">
                <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl"><Ship className="w-6 h-6" /></div>
                <div><p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{t('inspection.shipping')}</p><p className="text-2xl font-bold text-slate-800">{stats.shipCount}</p></div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm flex items-center gap-4">
                <div className="p-3 bg-purple-50 text-purple-600 rounded-xl"><Calendar className="w-6 h-6" /></div>
                <div><p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{t('inspection.today')}</p><p className="text-2xl font-bold text-slate-800">{stats.todayCount}</p></div>
            </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm flex flex-col h-[400px]">
                <div className="flex justify-between items-center mb-4"><h3 className="text-base font-bold text-slate-800 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-slate-400" /> {t('inspection.processDist')}</h3></div>
                <div className="flex-1 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={processData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} />
                            <XAxis dataKey="name" fontSize={10} angle={-15} textAnchor="end" height={60} />
                            <YAxis fontSize={10} />
                            <Tooltip />
                            <Bar dataKey="value" fill="#0D9488" radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm flex flex-col h-[400px]">
                <div className="flex justify-between items-center mb-4"><h3 className="text-base font-bold text-slate-800 flex items-center gap-2"><PieIcon className="w-4 h-4 text-slate-400" /> {t('inspection.docStatus')}</h3></div>
                <div className="flex-1 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie data={docStatusData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value" label={({name, value}) => `${name}: ${value}`}>
                                {docStatusData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.name === '无' || entry.name === 'Missing' ? '#EF4444' : '#10B981'} />)}
                            </Pie>
                            <Tooltip />
                            <Legend />
                        </PieChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    </div>
  );
};
