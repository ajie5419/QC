
import React from 'react';
import { Search, Filter, List, LayoutGrid, XCircle } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

interface PageToolbarProps {
    title?: string;
    viewMode?: 'list' | 'dashboard' | 'projects';
    onViewModeChange?: (mode: any) => void;
    searchQuery?: string;
    onSearchChange?: (query: string) => void;
    showFilters?: boolean;
    onToggleFilters?: () => void;
    actions?: React.ReactNode; 
    filterContent?: React.ReactNode; 
    extraLeft?: React.ReactNode;
    className?: string;
    // 增加：是否有活动筛选
    hasActiveFilters?: boolean;
    onResetFilters?: () => void;
}

export const PageToolbar: React.FC<PageToolbarProps> = ({
    viewMode, onViewModeChange,
    searchQuery, onSearchChange,
    showFilters, onToggleFilters,
    actions, filterContent, extraLeft, className = '',
    hasActiveFilters, onResetFilters
}) => {
    const { t } = useLanguage();

    return (
        <div className={`bg-white border-b border-gray-100 flex flex-col shrink-0 ${className}`}>
            <div className="px-6 py-3 flex items-center justify-between">
                <div className="flex items-center gap-4">
                    {onViewModeChange && viewMode && (
                        <div className="flex bg-gray-100 p-1 rounded-lg border border-gray-200">
                            <button 
                                onClick={() => onViewModeChange(viewMode === 'projects' ? 'projects' : 'dashboard')}
                                className={`p-1.5 rounded transition-all ${viewMode === 'dashboard' || viewMode === 'projects' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400'}`}
                            >
                                <LayoutGrid className="w-4 h-4" />
                            </button>
                            <button 
                                onClick={() => onViewModeChange('list')} 
                                className={`p-1.5 rounded transition-all ${viewMode === 'list' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400'}`}
                            >
                                <List className="w-4 h-4" />
                            </button>
                        </div>
                    )}

                    {extraLeft}

                    {onSearchChange && (
                        <div className="relative group">
                            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input 
                                type="text" 
                                value={searchQuery || ''}
                                onChange={(e) => onSearchChange(e.target.value)}
                                placeholder={t('action.search')} 
                                className="pl-9 pr-4 py-2 border border-transparent rounded-lg text-sm bg-gray-50 focus:bg-white border-gray-100 focus:border-blue-100 outline-none transition-all w-64" 
                            />
                        </div>
                    )}

                    {hasActiveFilters && onResetFilters && (
                        <button 
                            onClick={onResetFilters}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-600 rounded-lg text-xs font-bold hover:bg-red-100 transition-colors animate-in fade-in slide-in-from-left-2"
                        >
                            <XCircle className="w-3.5 h-3.5" />
                            {t('action.reset')}
                        </button>
                    )}
                </div>

                <div className="flex items-center gap-3">
                    {actions}
                </div>
            </div>

            <div className={`overflow-hidden transition-all duration-300 ease-in-out border-t border-gray-50 bg-gray-50/80 backdrop-blur-sm ${showFilters ? 'max-h-80 opacity-100' : 'max-h-0 opacity-0'}`}>
                {filterContent}
            </div>
        </div>
    );
};
