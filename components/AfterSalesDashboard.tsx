
import React, { useMemo } from 'react';
import { AfterSalesRecord } from '../types';
import { Activity, DollarSign, ShieldCheck, AlertTriangle, PieChart as PieIcon, BarChart3, Database, BarChart2, LucideIcon } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid, ComposedChart, Line } from 'recharts';
import { useLanguage } from '../contexts/LanguageContext';
import { formatCurrency, formatPercent } from '../utils/format';

interface AfterSalesDashboardProps {
  records: AfterSalesRecord[];
}

// Extended color palette to handle more categories before cycling
const COLORS = [
    '#3B82F6', '#6366F1', '#8B5CF6', '#EC4899', '#F59E0B', '#10B981',
    '#06B6D4', '#F43F5E', '#84CC16', '#EAB308', '#64748B', '#A855F7'
];

const CHART_HEIGHT_CLASS = "h-96"; // Standardized height

// Reusable Empty State Component
const EmptyChartState: React.FC<{ message: string }> = ({ message }) => (
    <div className="flex flex-col items-center justify-center h-full text-slate-300">
        <div className="p-4 bg-slate-50 rounded-full mb-3">
            <Database className="w-8 h-8 opacity-20" />
        </div>
        <p className="text-xs font-bold uppercase tracking-wider">{message}</p>
    </div>
);

export const AfterSalesDashboard: React.FC<AfterSalesDashboardProps> = ({ records }) => {
  const { t } = useLanguage();
  
  // --- 1. Generic Aggregation Logic ---
  const aggregateData = useMemo(() => (field: keyof AfterSalesRecord, fallback = 'Unknown') => {
      const counts: Record<string, number> = {};
      records.forEach(r => {
          const key = (r[field] as string) || fallback;
          counts[key] = (counts[key] || 0) + 1;
      });
      return Object.entries(counts)
          .sort((a, b) => b[1] - a[1])
          .map(([name, value]) => ({ name, value }));
  }, [records]);

  // --- 2. Pareto Logic ---
  const calculatePareto = (field: keyof AfterSalesRecord, fallback = 'Unknown') => {
      const counts = aggregateData(field, fallback);
      const total = counts.reduce((acc, curr) => acc + curr.value, 0);
      let cumulative = 0;
      
      return counts.map(item => {
          cumulative += item.value;
          return {
              name: item.name,
              count: item.value,
              cumulativePercentage: total > 0 ? Math.round((cumulative / total) * 100) : 0
          };
      }).slice(0, 10); // Limit to top 10 for readability
  };

  // --- 3. Data Preparation ---
  const stats = useMemo(() => {
    const total = records.length;
    const inWarranty = records.filter(r => r.warrantyStatus?.includes('In Warranty') || r.warrantyStatus?.includes('在保')).length;
    const warrantyRate = total > 0 ? ((inWarranty / total) * 100).toFixed(1) : '0.0';
    const totalLoss = records.reduce((acc, r) => acc + Number(r.qualityLoss || 0), 0);
    const totalClaim = records.reduce((acc, r) => acc + Number(r.actualClaim || 0), 0);
    return { total, inWarranty, warrantyRate, totalLoss, totalClaim };
  }, [records]);

  const productTypeData = useMemo(() => aggregateData('productType', t('common.unknownProject')), [aggregateData, t]);
  const deptData = useMemo(() => aggregateData('respDept', t('common.unknownPart')), [aggregateData, t]);
  const failureTypePareto = useMemo(() => calculatePareto('failureType', 'Unclassified'), [records]);
  const failureCausePareto = useMemo(() => calculatePareto('failureCause', 'Unclassified'), [records]);

  // Shared Pareto Chart Component
  const ParetoChartComponent = ({ data, title }: { data: any[], title: string }) => (
      <div className={`bg-white p-6 rounded-xl border border-slate-100 shadow-sm flex flex-col ${CHART_HEIGHT_CLASS}`}>
          <div className="flex justify-between items-center mb-4 shrink-0">
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-slate-400" /> {title}
              </h3>
          </div>
          <div className="flex-1 w-full min-h-0">
              {data.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={data} margin={{ top: 20, right: 30, bottom: 20, left: 20 }}>
                          <CartesianGrid stroke="#f5f5f5" />
                          <XAxis dataKey="name" scale="band" fontSize={10} tick={{fill: '#64748b'}} interval={0} angle={-15} textAnchor="end" height={40}/>
                          <YAxis yAxisId="left" fontSize={10} tick={{fill: '#64748b'}} label={{ value: t('dashboard.frequency'), angle: -90, position: 'insideLeft', fontSize: 10, fill: '#94a3b8' }}/>
                          <YAxis yAxisId="right" orientation="right" fontSize={10} tick={{fill: '#64748b'}} unit="%" domain={[0, 100]} label={{ value: t('dashboard.cumulative'), angle: 90, position: 'insideRight', fontSize: 10, fill: '#94a3b8' }}/>
                          <Tooltip 
                              formatter={(value, name) => [
                                  name === 'cumulativePercentage' ? `${value}%` : value, 
                                  name === 'cumulativePercentage' ? t('dashboard.cumulative') : t('dashboard.frequency')
                              ]}
                          />
                          <Bar yAxisId="left" dataKey="count" barSize={30} fill="#3b82f6" radius={[4, 4, 0, 0]} />
                          <Line yAxisId="right" type="monotone" dataKey="cumulativePercentage" stroke="#ef4444" strokeWidth={2} dot={{r: 3}} />
                      </ComposedChart>
                  </ResponsiveContainer>
              ) : (
                  <EmptyChartState message={t('common.noData')} />
              )}
          </div>
      </div>
  );

  return (
    <div className="p-6 space-y-6 bg-slate-50/50 h-full overflow-y-auto">
        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <KpiCard 
                title={t('dashboard.total')} 
                value={stats.total} 
                icon={Activity} 
                color="blue" 
            />
            <KpiCard 
                title={t('status.inwarranty')} 
                value={stats.inWarranty} 
                subValue={`${stats.warrantyRate}%`}
                subValueColor="text-green-600"
                icon={ShieldCheck} 
                color="green" 
            />
            <KpiCard 
                title={t('dashboard.estLoss')} 
                value={`¥${formatCurrency(stats.totalLoss)}`} 
                icon={AlertTriangle} 
                color="purple" 
                isMono
            />
            <KpiCard 
                title={t('loss.totalClaims')} 
                value={`¥${formatCurrency(stats.totalClaim)}`} 
                icon={DollarSign} 
                color="orange" 
                isMono
            />
        </div>

        {/* Charts Row 1: Distribution */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Pie Chart: Product Type */}
            <div className={`bg-white p-6 rounded-xl border border-slate-100 shadow-sm flex flex-col ${CHART_HEIGHT_CLASS}`}>
                <div className="flex justify-between items-center mb-4 shrink-0">
                    <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                        <PieIcon className="w-4 h-4 text-slate-400" /> {t('form.productType')}
                    </h3>
                </div>
                <div className="flex-1 w-full min-h-0">
                    {productTypeData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie 
                                    data={productTypeData} 
                                    cx="50%" cy="50%" 
                                    innerRadius={60} 
                                    outerRadius={100} 
                                    paddingAngle={2} 
                                    dataKey="value" 
                                    label={({name, percent}) => `${name} ${(percent * 100).toFixed(0)}%`}
                                >
                                    {productTypeData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip />
                                <Legend />
                            </PieChart>
                        </ResponsiveContainer>
                    ) : (
                        <EmptyChartState message={t('common.noData')} />
                    )}
                </div>
            </div>

            {/* Bar Chart: Department */}
            <div className={`bg-white p-6 rounded-xl border border-slate-100 shadow-sm flex flex-col ${CHART_HEIGHT_CLASS}`}>
                <div className="flex justify-between items-center mb-4 shrink-0">
                    <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-slate-400" /> {t('form.respDept')}
                    </h3>
                </div>
                <div className="flex-1 w-full min-h-0">
                    {deptData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart 
                                data={deptData} 
                                layout="vertical" 
                                margin={{ top: 5, right: 30, left: 40, bottom: 5 }}
                            >
                                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                                <XAxis type="number" fontSize={10} />
                                <YAxis 
                                    dataKey="name" 
                                    type="category" 
                                    width={100} 
                                    fontSize={10} 
                                    tickFormatter={(val) => val.length > 10 ? `${val.substring(0, 10)}...` : val}
                                />
                                <Tooltip />
                                <Bar dataKey="value" fill="#8B5CF6" radius={[0, 4, 4, 0]} barSize={24} name={t('dashboard.total')}>
                                    {deptData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    ) : (
                        <EmptyChartState message={t('common.noData')} />
                    )}
                </div>
            </div>
        </div>

        {/* Charts Row 2: Pareto Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ParetoChartComponent data={failureTypePareto} title={t('dashboard.paretoType')} />
            <ParetoChartComponent data={failureCausePareto} title={t('dashboard.paretoCause')} />
        </div>
    </div>
  );
};

// Sub-component for uniform KPI cards with overflow handling
const KpiCard: React.FC<{
    title: string;
    value: string | number;
    subValue?: string;
    subValueColor?: string;
    icon: LucideIcon;
    color: 'blue' | 'green' | 'purple' | 'orange';
    isMono?: boolean;
}> = ({ title, value, subValue, subValueColor, icon: Icon, color, isMono }) => {
    const styles = {
        blue: { bg: 'bg-blue-50', text: 'text-blue-600' },
        green: { bg: 'bg-green-50', text: 'text-green-600' },
        purple: { bg: 'bg-purple-50', text: 'text-purple-600' },
        orange: { bg: 'bg-orange-50', text: 'text-orange-600' },
    }[color];

    return (
        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm flex items-center gap-4 min-w-0">
            <div className={`p-3 rounded-xl shrink-0 ${styles.bg} ${styles.text}`}>
                <Icon className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1">
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest truncate" title={title}>
                    {title}
                </p>
                <div className="flex items-baseline gap-2 min-w-0">
                    <p className={`text-2xl font-black text-slate-800 truncate ${isMono ? 'font-mono tracking-tight' : ''}`} title={String(value)}>
                        {value}
                    </p>
                    {subValue && (
                        <span className={`text-xs font-black truncate ${subValueColor || 'text-slate-400'}`}>
                            {subValue}
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
};
