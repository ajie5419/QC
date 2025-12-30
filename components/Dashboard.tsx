
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { QualityRecord } from '../types';
import { Activity, AlertCircle, CheckCircle, DollarSign, Filter, Calendar, X, ChevronDown, CheckSquare, Square, PieChart as PieIcon, BarChart3, TrendingUp } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { formatCurrency } from '../utils/format';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, 
  PieChart, Pie, Cell, AreaChart, Area 
} from 'recharts';

interface DashboardProps {
  baseRecords: QualityRecord[]; 
  uniqueDepts: string[];
}

export const Dashboard: React.FC<DashboardProps> = ({ 
  baseRecords,
  uniqueDepts,
}) => {
  const { t } = useLanguage();
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedDepts, setSelectedDepts] = useState<string[]>([]); 
  const [statusFilter, setStatusFilter] = useState<'All' | 'Open' | 'Closed'>('All');
  const [isDeptDropdownOpen, setIsDeptDropdownOpen] = useState(false);
  const deptDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (deptDropdownRef.current && !deptDropdownRef.current.contains(event.target as Node)) {
        setIsDeptDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const dashboardFilteredRecords = useMemo(() => {
      return baseRecords.filter(r => {
          const rDate = r.date;
          const matchesDate = (!startDate || rDate >= startDate) && (!endDate || rDate <= endDate);
          const rDept = r.responsibleDepartment || 'Unassigned';
          const matchesDept = selectedDepts.length === 0 || selectedDepts.includes(rDept);
          return matchesDate && matchesDept;
      });
  }, [baseRecords, startDate, endDate, selectedDepts]);

  const chartRecords = useMemo(() => {
      return dashboardFilteredRecords.filter(r => {
          return statusFilter === 'All' || r.status === statusFilter;
      });
  }, [dashboardFilteredRecords, statusFilter]);

  const stats = useMemo(() => {
    const total = dashboardFilteredRecords.length;
    const open = dashboardFilteredRecords.filter(r => r.status === 'Open').length;
    const closed = dashboardFilteredRecords.filter(r => r.status === 'Closed').length;
    const totalLoss = dashboardFilteredRecords.reduce((acc, r) => acc + Number(r.lossAmount || 0), 0);
    const openRate = total > 0 ? ((open / total) * 100).toFixed(1) : '0.0';

    return { total, open, closed, totalLoss, openRate };
  }, [dashboardFilteredRecords]);

  // Data for Recharts
  const deptData = useMemo(() => {
    const counts: Record<string, number> = {};
    chartRecords.forEach(r => {
      const dept = r.responsibleDepartment || 'Unassigned';
      counts[dept] = (counts[dept] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([name, value]) => ({ name, value }));
  }, [chartRecords]);

  const monthlyData = useMemo(() => {
    const counts: Record<string, number> = {};
    chartRecords.forEach(r => {
      const month = r.date ? r.date.substring(0, 7) : 'Unknown'; 
      counts[month] = (counts[month] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  }, [chartRecords]);

  const COLORS = ['#3B82F6', '#6366F1', '#8B5CF6', '#EC4899', '#F59E0B', '#10B981'];

  const toggleDept = (dept: string) => {
      setSelectedDepts(prev => 
        prev.includes(dept) ? prev.filter(d => d !== dept) : [...prev, dept]
      );
  };

  const selectAllDepts = () => {
      if (selectedDepts.length === uniqueDepts.length) setSelectedDepts([]); 
      else setSelectedDepts([...uniqueDepts]); 
  };

  const clearFilters = () => {
      setStartDate('');
      setEndDate('');
      setSelectedDepts([]);
      setStatusFilter('All');
  };

  const hasActiveFilters = startDate || endDate || selectedDepts.length > 0 || statusFilter !== 'All';

  return (
    <div className="flex flex-col h-full bg-slate-50/50">
      
      {/* Dashboard Toolbar */}
      <div className="bg-white border-b border-gray-100 px-6 py-3 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-10 shadow-sm">
         <div className="flex items-center gap-3">
             <div className="flex items-center gap-2 text-slate-700 text-sm font-bold bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
                <Filter className="w-4 h-4" /> {t('dashboard.analyticsFilters')}
             </div>
             
             <div className="flex items-center gap-2 bg-white rounded-lg px-2 py-1 border border-slate-200 hover:border-blue-300 transition focus-within:ring-2 focus-within:ring-blue-100">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="bg-transparent border-none text-xs w-24 focus:ring-0 text-slate-600 p-0" />
                <span className="text-slate-300 text-xs">-</span>
                <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="bg-transparent border-none text-xs w-24 focus:ring-0 text-slate-600 p-0" />
             </div>

             {/* Multi-Select Dept Filter */}
             <div className="relative" ref={deptDropdownRef}>
                <button onClick={() => setIsDeptDropdownOpen(!isDeptDropdownOpen)} className={`flex items-center gap-2 px-3 py-1.5 border rounded-lg text-xs font-medium transition ${isDeptDropdownOpen ? 'border-blue-500 ring-2 ring-blue-100 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
                    <Activity className="w-3.5 h-3.5" />
                    {selectedDepts.length === 0 ? t('dashboard.selectDepts') : `${selectedDepts.length} Selected`}
                    <ChevronDown className={`w-3 h-3 transition-transform ${isDeptDropdownOpen ? 'rotate-180' : ''}`} />
                </button>
                
                {isDeptDropdownOpen && (
                    <div className="absolute top-full left-0 mt-1 w-56 bg-white border border-gray-200 rounded-xl shadow-xl z-20 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                        <div className="p-2 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                            <span className="text-[10px] font-bold text-gray-500 uppercase">{t('dashboard.selectDepts')}</span>
                            <button onClick={selectAllDepts} className="text-[10px] text-blue-600 font-medium hover:underline">
                                {selectedDepts.length === uniqueDepts.length ? t('dashboard.clearSelection') : t('dashboard.selectAll')}
                            </button>
                        </div>
                        <div className="max-h-60 overflow-y-auto p-1">
                            {uniqueDepts.map(dept => {
                                const isSelected = selectedDepts.includes(dept);
                                return (
                                    <div key={dept} onClick={() => toggleDept(dept)} className={`flex items-center gap-2 px-3 py-2 text-xs rounded-lg cursor-pointer transition ${isSelected ? 'bg-blue-50 text-blue-700' : 'hover:bg-gray-50 text-gray-700'}`}>
                                        {isSelected ? <CheckSquare className="w-3.5 h-3.5 text-blue-600" /> : <Square className="w-3.5 h-3.5 text-gray-300" />}
                                        {dept}
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                )}
             </div>
         </div>

         {hasActiveFilters && (
             <button onClick={clearFilters} className="flex items-center gap-1 text-xs text-red-500 font-medium hover:bg-red-50 px-3 py-1.5 rounded-lg transition">
                <X className="w-3.5 h-3.5" /> {t('action.reset')}
             </button>
         )}
      </div>

      <div className="p-6 space-y-6 overflow-y-auto flex-1 animate-in fade-in duration-300">
        
        {/* KPI Cards Row */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <button onClick={() => setStatusFilter('All')} className={`text-left p-5 rounded-xl border flex items-center gap-4 transition-all relative outline-none ${statusFilter === 'All' ? 'bg-white border-blue-200 ring-2 ring-blue-500/10 shadow-md scale-[1.02]' : 'bg-white border-slate-100 hover:border-blue-100 hover:shadow-sm opacity-70 hover:opacity-100'}`}>
                <div className={`p-3 rounded-xl ${statusFilter === 'All' ? 'bg-blue-50 text-blue-600' : 'bg-slate-50 text-slate-400'}`}><Activity className="w-6 h-6" /></div>
                <div>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{t('dashboard.total')}</p>
                    <p className="text-2xl font-bold text-slate-800">{stats.total}</p>
                </div>
            </button>

            <button onClick={() => setStatusFilter(statusFilter === 'Open' ? 'All' : 'Open')} className={`text-left p-5 rounded-xl border flex items-center gap-4 transition-all relative outline-none ${statusFilter === 'Open' ? 'bg-white border-red-200 ring-2 ring-red-500/10 shadow-md scale-[1.02]' : 'bg-white border-slate-100 hover:border-red-100 hover:shadow-sm opacity-70 hover:opacity-100'}`}>
                <div className={`p-3 rounded-xl ${statusFilter === 'Open' ? 'bg-red-50 text-red-600' : 'bg-slate-50 text-slate-400'}`}><AlertCircle className="w-6 h-6" /></div>
                <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('dashboard.open')}</p>
                    <div className="flex items-end gap-2">
                        <p className="text-2xl font-bold text-red-700">{stats.open}</p>
                        <span className="text-xs text-red-400 font-medium mb-1.5">{stats.openRate}% {t('dashboard.rate')}</span>
                    </div>
                </div>
            </button>

            <button onClick={() => setStatusFilter(statusFilter === 'Closed' ? 'All' : 'Closed')} className={`text-left p-5 rounded-xl border flex items-center gap-4 transition-all outline-none ${statusFilter === 'Closed' ? 'bg-white border-green-200 ring-2 ring-green-500/10 shadow-md scale-[1.02]' : 'bg-white border-slate-100 hover:border-green-100 hover:shadow-sm opacity-70 hover:opacity-100'}`}>
                <div className={`p-3 rounded-xl ${statusFilter === 'Closed' ? 'bg-green-50 text-green-600' : 'bg-slate-50 text-slate-400'}`}><CheckCircle className="w-6 h-6" /></div>
                <div>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{t('dashboard.closed')}</p>
                    <p className="text-2xl font-bold text-green-700">{stats.closed}</p>
                </div>
            </button>

            <div className="bg-white p-5 rounded-xl border border-indigo-50 shadow-[0_2px_10px_rgba(0,0,0,0.03)] flex items-center gap-4">
                <div className="p-3 bg-indigo-50 rounded-xl text-indigo-600"><DollarSign className="w-6 h-6" /></div>
                <div>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{t('dashboard.estLoss')}</p>
                    <p className="text-2xl font-black text-slate-800 tracking-tight font-mono tabular-nums">¥{formatCurrency(stats.totalLoss)}</p>
                </div>
            </div>
        </div>

        {/* Charts omitted for brevity - no logic changes here */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 min-h-[400px]">
            <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-[0_2px_10px_rgba(0,0,0,0.03)] flex flex-col">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-base font-bold text-slate-800 flex items-center gap-2"><PieIcon className="w-4 h-4 text-slate-400" /> {t('dashboard.deptDist')}</h3>
                </div>
                <div className="flex-1 w-full min-h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie data={deptData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                                {deptData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                            </Pie>
                            <Tooltip />
                            <Legend />
                        </PieChart>
                    </ResponsiveContainer>
                </div>
            </div>
            <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-[0_2px_10px_rgba(0,0,0,0.03)] flex flex-col">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-base font-bold text-slate-800 flex items-center gap-2"><TrendingUp className="w-4 h-4 text-slate-400" /> {t('dashboard.trend')}</h3>
                </div>
                <div className="flex-1 w-full min-h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={monthlyData}>
                            <defs><linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#3B82F6" stopOpacity={0.8}/><stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/></linearGradient></defs>
                            <XAxis dataKey="name" fontSize={10} stroke="#94a3b8" /><YAxis fontSize={10} stroke="#94a3b8" /><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" /><Tooltip /><Area type="monotone" dataKey="count" stroke="#3B82F6" fillOpacity={1} fill="url(#colorCount)" /></AreaChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};
