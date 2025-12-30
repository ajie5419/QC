
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

interface TableState {
    page: number;
    pageSize: number;
    searchQuery: string;
    filters: Record<string, any>;
    sort: { key: string; order: 'asc' | 'desc' } | null;
}

// Fix: Added initialFilters parameter to resolve "Expected 0-1 arguments, but got 2" in view components
export function useTableManager(initialPageSize = 20, initialFilters: Record<string, any> = {}) {
    const [searchParams, setSearchParams] = useSearchParams();

    // 从 URL 派生当前状态
    const state = useMemo(() => {
        const page = parseInt(searchParams.get('page') || '1');
        const pageSize = parseInt(searchParams.get('pageSize') || String(initialPageSize));
        const searchQuery = searchParams.get('q') || '';
        const sortKey = searchParams.get('sortBy');
        const sortOrder = searchParams.get('sortOrder') as 'asc' | 'desc' | null;

        const filters: Record<string, any> = {};
        searchParams.forEach((value, key) => {
            if (!['page', 'pageSize', 'q', 'sortBy', 'sortOrder'].includes(key)) {
                filters[key] = value;
            }
        });

        return {
            page,
            pageSize,
            searchQuery,
            // Fix: Merge initialFilters with URL filters (URL values override initial defaults)
            filters: { ...initialFilters, ...filters },
            sort: sortKey ? { key: sortKey, order: sortOrder || 'desc' } : null
        };
    }, [searchParams, initialPageSize, initialFilters]);

    // 更新 URL 的辅助函数
    const updateParams = useCallback((newParams: Record<string, string | null | undefined>) => {
        setSearchParams(prev => {
            const next = new URLSearchParams(prev);
            Object.entries(newParams).forEach(([key, value]) => {
                if (value === null || value === undefined || value === '' || value === 'All') {
                    next.delete(key);
                } else {
                    next.set(key, String(value));
                }
            });
            return next;
        }, { replace: true });
    }, [setSearchParams]);

    const setPage = useCallback((page: number) => {
        updateParams({ page: String(page) });
    }, [updateParams]);

    const setSearch = useCallback((query: string) => {
        updateParams({ q: query, page: '1' });
    }, [updateParams]);

    const setFilter = useCallback((key: string, value: any) => {
        updateParams({ [key]: value, page: '1' });
    }, [updateParams]);

    const setSort = useCallback((key: string) => {
        const currentSort = state.sort;
        let newOrder: string | null = 'asc';
        
        if (currentSort?.key === key) {
            newOrder = currentSort.order === 'asc' ? 'desc' : null;
        }

        updateParams({ 
            sortBy: newOrder ? key : null, 
            sortOrder: newOrder,
            page: '1' 
        });
    }, [state.sort, updateParams]);

    const reset = useCallback(() => {
        setSearchParams(new URLSearchParams());
    }, [setSearchParams]);

    return {
        ...state,
        setPage,
        setSearch,
        setFilter,
        setSort,
        reset
    };
}
