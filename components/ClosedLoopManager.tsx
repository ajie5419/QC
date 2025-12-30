
import React, { useMemo, useState } from 'react';
import { dbService } from '../services/db';
import { ArrowRight, LifeBuoy, Wrench, Search, Zap, CheckCircle2, AlertTriangle, BookOpen, BrainCircuit } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { safeDate } from '../utils/dateUtils';
import { useQuery } from '@tanstack/react-query';
import { StatusBadge } from './common/StatusBadge';
import { DFMEARecord } from '../types';

interface ClosedLoopManagerProps {
    onConvertToDFMEA?: (data: Partial<DFMEARecord>) => void;
}

interface IssueItem {
    id: string;
    type: 'Engineering' | 'AfterSales';
    date: string;
    product: string;
    issue: string;
    cause: string;
    solution: string;
    status: string;
}

export const ClosedLoopManager: React.FC<ClosedLoopManagerProps> = ({ onConvertToDFMEA }) => {
    const { t } = useLanguage();
    const [searchQuery, setSearchQuery] = useState('');
    const [filterProduct, setFilterProduct] = useState('');

    const { data: asRecords = [], isLoading: loadingAS } = useQuery({ 
        queryKey: ['closed_loop_as_all'], 
        queryFn: () => dbService.getAllAfterSalesRecords() 
    });
    
    const { data: engRecords = [], isLoading: loadingEng } = useQuery({ 
        queryKey: ['closed_loop_eng_all'], 
        queryFn: () => dbService.getAllRecords() 
    });

    const combinedIssues: IssueItem[] = useMemo(() => {
        const list: IssueItem[] = [];
        
        // Map Engineering Records
        engRecords.forEach(r => {
            if (r.status === 'Closed' || r.analysis) { // Only show analyzed/closed issues
                list.push({
                    id: r.id,
                    type: 'Engineering',
                    date: r.date,
                    product: r.partName,
                    issue: r.description,
                    cause: r.analysis || '',
                    solution: r.solution || '',
                    status: r.status
                });
            }
        });

        // Map After Sales Records
        asRecords.forEach(r => {
            if (r.claimStatus === 'Closed' || r.actualSolution) {
                list.push({
                    id: r.id,
                    type: 'AfterSales',
                    date: r.occurDate || r.createdAt.toString(),
                    product: r.productType || r.projectName,
                    issue: r.issueDescription,
                    cause: r.failureCause || '', // Use the new failure fields if available
                    solution: r.actualSolution || r.solution || '',
                    status: r.claimStatus
                });
            }
        });

        return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [asRecords, engRecords]);

    const filteredIssues = useMemo(() => {
        return combinedIssues.filter(item => {
            const matchSearch = 
                item.issue.toLowerCase().includes(searchQuery.toLowerCase()) || 
                item.product.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.cause.toLowerCase().includes(searchQuery.toLowerCase());
            
            const matchProduct = !filterProduct || item.product.includes(filterProduct);
            
            return matchSearch && matchProduct;
        });
    }, [combinedIssues, searchQuery, filterProduct]);

    const handleConvert = (item: IssueItem) => {
        if (!onConvertToDFMEA) return;
        
        const dfmeaData: Partial<DFMEARecord> = {
            item: item.product,
            failureMode: item.issue,
            cause: item.cause,
            preventionControl: `${t('closedLoop.refPrefix')}${item.solution}`,
            severity: 5,
            occurrence: 3,
            detection: 3
        };
        onConvertToDFMEA(dfmeaData);
    };

    return (
        <div className="bg-slate-50/50 h-full overflow-y-auto p-6 flex flex-col">
            <div className="mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-lg font-black text-slate-800 flex items-center gap-2">
                        <BookOpen className="w-5 h-5 text-indigo-600" />
                        {t('closedLoop.title')}
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">{t('closedLoop.subtitle')}</p>
                </div>
                
                <div className="flex gap-3">
                    <div className="relative group">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-slate-600 transition-colors" />
                        <input 
                            type="text" 
                            value={searchQuery} 
                            onChange={e => setSearchQuery(e.target.value)}
                            placeholder={t('closedLoop.searchPlaceholder')}
                            className="pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-slate-200 outline-none transition-all w-64"
                        />
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-4">
                {filteredIssues.map((item) => (
                    <div key={item.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-all group">
                        <div className="flex justify-between items-start mb-3">
                            <div className="flex items-center gap-2">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${item.type === 'Engineering' ? 'bg-blue-50 text-blue-700' : 'bg-green-50 text-green-700'}`}>
                                    {item.type === 'Engineering' ? t('issueType.engineering') : t('issueType.aftersales')}
                                </span>
                                <span className="text-xs font-mono text-slate-400">{safeDate(item.date)}</span>
                                <span className="font-bold text-slate-700 text-sm bg-slate-100 px-2 py-0.5 rounded">{item.product}</span>
                            </div>
                            {onConvertToDFMEA && (
                                <button 
                                    onClick={() => handleConvert(item)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-bold hover:bg-indigo-100 hover:shadow-sm transition-all"
                                >
                                    <BrainCircuit className="w-3.5 h-3.5" />
                                    {t('action.convertToDfmea')}
                                </button>
                            )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="bg-red-50/30 p-3 rounded-lg border border-red-50">
                                <div className="text-[10px] font-bold text-red-400 uppercase mb-1 flex items-center gap-1">
                                    <AlertTriangle className="w-3 h-3"/> {t('form.failureMode')}
                                </div>
                                <div className="text-sm font-medium text-slate-800">{item.issue}</div>
                            </div>
                            
                            <div className="bg-amber-50/30 p-3 rounded-lg border border-amber-50">
                                <div className="text-[10px] font-bold text-amber-500 uppercase mb-1 flex items-center gap-1">
                                    <Search className="w-3 h-3"/> {t('form.cause')}
                                </div>
                                <div className="text-sm font-medium text-slate-700">{item.cause || <span className="text-slate-400 italic">{t('closedLoop.analysisPending')}</span>}</div>
                            </div>

                            <div className="bg-green-50/30 p-3 rounded-lg border border-green-50">
                                <div className="text-[10px] font-bold text-green-600 uppercase mb-1 flex items-center gap-1">
                                    <CheckCircle2 className="w-3 h-3"/> {t('form.solution')}
                                </div>
                                <div className="text-sm font-medium text-slate-700">{item.solution || <span className="text-slate-400 italic">{t('closedLoop.solutionPending')}</span>}</div>
                            </div>
                        </div>
                    </div>
                ))}
                
                {filteredIssues.length === 0 && (
                    <div className="text-center py-20 text-slate-400 bg-white rounded-xl border border-dashed border-slate-200">
                        <Search className="w-10 h-10 mx-auto mb-2 opacity-20"/>
                        <p>{t('common.noData')}</p>
                    </div>
                )}
            </div>
        </div>
    );
};
