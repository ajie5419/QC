
import React, { useState, useRef, useEffect, memo, forwardRef } from 'react';
import { Filter, ChevronUp, ChevronDown, Search, X } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

// --- Base Components (Memoized for Performance) ---

export const TableContainer: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = "" }) => (
    <div className={`relative border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm flex flex-col h-full ${className}`}>
        {/* Decorative shadow hint for scroll */}
        <div className="absolute right-0 top-0 bottom-0 w-4 bg-gradient-to-l from-slate-100/30 to-transparent pointer-events-none z-10"></div>
        <div className="flex-1 overflow-auto scrollbar-thin relative bg-white">
            {children}
        </div>
    </div>
);

export const Table: React.FC<React.TableHTMLAttributes<HTMLTableElement>> = ({ children, className = "", ...props }) => (
    <table className={`w-full text-left border-collapse min-w-full bg-white ${className}`} {...props}>
        {children}
    </table>
);

export const Thead: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({ children, className = "" }) => (
    <thead className={`bg-slate-50/90 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-20 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ${className}`}>
        {children}
    </thead>
);

export const Tbody: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({ children, className = "" }) => (
    <tbody className={`divide-y divide-slate-100 ${className}`}>
        {children}
    </tbody>
);

// Memoized Row to prevent re-renders of all rows when one changes
export const Tr = memo<React.HTMLAttributes<HTMLTableRowElement>>(({ children, className = "", onClick, ...props }) => (
    <tr 
        className={`transition-colors hover:bg-blue-50/60 even:bg-slate-50/30 group ${onClick ? 'cursor-pointer active:bg-blue-100/50' : ''} ${className}`} 
        onClick={onClick}
        {...props}
    >
        {children}
    </tr>
));

// Memoized Cell
export const Td = memo<React.TdHTMLAttributes<HTMLTableCellElement>>(({ children, className = "", ...props }) => (
    <td className={`px-3 py-3 text-xs text-slate-700 whitespace-nowrap border-r border-transparent last:border-r-0 ${className}`} {...props}>
        {children}
    </td>
));

// Memoized Header Cell
export const Th = memo(forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement>>(({ children, className = "", ...props }, ref) => (
    <th ref={ref} className={`px-3 py-3 whitespace-nowrap text-[11px] font-extrabold text-slate-500 uppercase tracking-wider border-r border-slate-200/50 last:border-r-0 select-none ${className}`} {...props}>
        {children}
    </th>
)));

// --- Advanced Feature: Filterable Header ---

interface FilterableThProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
    label: string;
    field: string;
    currentFilter?: any;
    onFilter: (value: any) => void;
    currentSort?: { key: string; order: 'asc' | 'desc' } | null;
    onSort?: (key: string) => void;
    options?: { label: string; value: any }[]; // Predefined options (e.g. Status)
}

export const FilterableTh: React.FC<FilterableThProps> = ({ 
    label, 
    field, 
    currentFilter, 
    onFilter, 
    currentSort, 
    onSort, 
    options, 
    className = "", 
    ...props 
}) => {
    const { t } = useLanguage();
    const [isOpen, setIsOpen] = useState(false);
    const [searchValue, setSearchValue] = useState(currentFilter || '');
    const [coords, setCoords] = useState<{top: number, left: number} | null>(null);
    
    const thRef = useRef<HTMLTableCellElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);

    const isActive = currentFilter !== undefined && currentFilter !== '' && currentFilter !== 'All';
    const isSorted = currentSort?.key === field;
    const isCentered = className.includes('text-center');

    // Handle click outside to close popover
    useEffect(() => {
        if (!isOpen) return;
        const handleClickOutside = (e: MouseEvent) => {
            if (popoverRef.current && !popoverRef.current.contains(e.target as Node) && 
                thRef.current && !thRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isOpen]);

    // Position Calculation and Scroll Handling
    useEffect(() => {
        if (isOpen && thRef.current) {
            const rect = thRef.current.getBoundingClientRect();
            // Default width of popup: w-64 = 16rem = 256px
            const width = 256; 
            let left = rect.left;
            
            // If near right edge, align to right of column
            if (rect.left + width > window.innerWidth - 20) {
                left = Math.max(10, rect.right - width);
            }
            
            setCoords({
                top: rect.bottom + 4,
                left: left
            });
        }
    }, [isOpen]);

    // Close on scroll to prevent floating weirdness
    useEffect(() => {
        if (!isOpen) return;
        const handleScroll = () => setIsOpen(false);
        window.addEventListener('scroll', handleScroll, true); // Capture phase
        return () => window.removeEventListener('scroll', handleScroll, true);
    }, [isOpen]);

    // Sync local search state
    useEffect(() => {
        setSearchValue(currentFilter || '');
    }, [currentFilter]);

    return (
        <Th ref={thRef} className={`group/th relative ${isActive ? 'bg-blue-50/50 text-blue-700' : ''} ${className}`} {...props}>
            <div className={`flex items-center gap-1.5 h-full w-full ${isCentered ? 'justify-center' : 'justify-between'}`}>
                {/* Sort Trigger */}
                <div 
                    className={`flex items-center gap-1.5 py-1 ${onSort ? 'cursor-pointer hover:text-slate-900 transition-colors' : ''}`}
                    onClick={() => onSort && onSort(field)}
                    title={onSort ? "Click to sort" : undefined}
                >
                    <span>{label}</span>
                    {onSort && (
                        <div className="flex flex-col w-3">
                            {isSorted && currentSort ? (
                                currentSort.order === 'asc' ? <ChevronUp className="w-3 h-3 text-blue-600 stroke-[3]" /> : <ChevronDown className="w-3 h-3 text-blue-600 stroke-[3]" />
                            ) : (
                                <div className="h-3 w-3 opacity-0 group-hover/th:opacity-20 bg-slate-400 mask-chevron" />
                            )}
                        </div>
                    )}
                </div>
                
                {/* Filter Trigger */}
                <button 
                    onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }}
                    className={`p-1 rounded-md transition-all duration-200 ${
                        isActive 
                            ? 'text-blue-600 bg-blue-100 ring-1 ring-blue-200' 
                            : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 opacity-0 group-hover/th:opacity-100'
                    }`}
                    title="Filter"
                >
                    <Filter className="w-3 h-3" strokeWidth={isActive ? 2.5 : 2} />
                </button>
            </div>

            {/* Filter Popover - Fixed Position Portal-like behavior */}
            {isOpen && coords && (
                <div 
                    ref={popoverRef} 
                    style={{ top: coords.top, left: coords.left }}
                    className="fixed z-[9999] w-64 bg-white shadow-xl shadow-slate-200/50 border border-slate-100 rounded-xl p-3 animate-in fade-in zoom-in-95 duration-150 font-normal tracking-normal text-left"
                >
                    {/* Header */}
                    <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-50">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('action.filter')}</span>
                        {isActive && (
                            <button 
                                onClick={() => { onFilter(''); setIsOpen(false); }} 
                                className="flex items-center gap-1 text-[10px] text-red-500 hover:bg-red-50 px-1.5 py-0.5 rounded transition-colors font-bold"
                            >
                                <X className="w-3 h-3" /> {t('action.clear')}
                            </button>
                        )}
                    </div>

                    {options ? (
                        /* Predefined Options Mode */
                        <div className="space-y-1 max-h-56 overflow-y-auto scrollbar-thin -mx-1 px-1">
                            <button 
                                onClick={() => { onFilter('All'); setIsOpen(false); }}
                                className={`w-full text-left px-3 py-2 text-xs rounded-lg transition-all flex items-center justify-between group ${
                                    !isActive ? 'bg-blue-50 text-blue-700 font-bold' : 'hover:bg-slate-50 text-slate-600'
                                }`}
                            >
                                <span>{t('status.all')}</span>
                                {!isActive && <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>}
                            </button>
                            {options.map(opt => {
                                const isOptActive = currentFilter === opt.value;
                                return (
                                    <button 
                                        key={opt.value}
                                        onClick={() => { onFilter(opt.value); setIsOpen(false); }}
                                        className={`w-full text-left px-3 py-2 text-xs rounded-lg transition-all flex items-center justify-between ${
                                            isOptActive ? 'bg-blue-50 text-blue-700 font-bold' : 'hover:bg-slate-50 text-slate-600'
                                        }`}
                                    >
                                        <span>{opt.label}</span>
                                        {isOptActive && <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>}
                                    </button>
                                );
                            })}
                        </div>
                    ) : (
                        /* Text Search Mode */
                        <div className="space-y-3">
                            <div className="relative">
                                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input 
                                    autoFocus
                                    type="text"
                                    value={searchValue}
                                    onChange={(e) => setSearchValue(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            onFilter(searchValue);
                                            setIsOpen(false);
                                        }
                                    }}
                                    placeholder={t('action.search') + "..."}
                                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all placeholder:text-slate-400 text-slate-700"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <button 
                                    onClick={() => setIsOpen(false)}
                                    className="px-3 py-2 bg-white border border-slate-200 text-slate-600 rounded-lg text-[10px] font-bold hover:bg-slate-50 transition-colors"
                                >
                                    {t('action.cancel')}
                                </button>
                                <button 
                                    onClick={() => { onFilter(searchValue); setIsOpen(false); }}
                                    className="px-3 py-2 bg-slate-900 text-white rounded-lg text-[10px] font-bold hover:bg-slate-800 shadow-sm transition-all active:scale-95"
                                >
                                    {t('action.save')}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </Th>
    );
};

export const TableEmpty: React.FC<{ colSpan: number; message?: string }> = ({ colSpan, message }) => {
    const { t } = useLanguage();
    return (
        <tr>
            <td colSpan={colSpan} className="py-20 text-center select-none">
                <div className="flex flex-col items-center justify-center gap-3">
                    <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center border-2 border-dashed border-slate-200">
                        <Search className="w-6 h-6 text-slate-300" />
                    </div>
                    <span className="text-sm font-medium text-slate-400">{message || t('common.noData')}</span>
                </div>
            </td>
        </tr>
    );
};
