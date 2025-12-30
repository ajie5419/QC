
import React, { useState, useMemo } from 'react';
import * as ReactRouterDOM from 'react-router-dom';
import { QualityRecord, PaginatedResult } from '../types';
import { dbService } from '../services/db';
import { QualityTable } from './QualityTable';
import { RecordModal } from './RecordModal';
import { Dashboard } from './Dashboard';
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useTableManager } from '../hooks/useTableManager';
import { useStandardCRUD } from '../hooks/useStandardCRUD';
import { usePermission } from '../hooks/usePermission';
import { Button } from './common/Button';
import { PageToolbar } from './common/PageLayout';
import { PERMISSIONS } from '../constants/permissions';
import { Plus, Zap, Lock } from 'lucide-react';
import { generateEngineeringTestData } from '../utils/demoData';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from './Toast';

const { useOutletContext, useLocation } = ReactRouterDOM;

export const EngineeringView: React.FC<{ initialFilters?: { status?: string } }> = ({ initialFilters }) => {
    const { t } = useLanguage();
    const { currentUser, departments, refreshMetadata } = useApp();
    const { currentYear } = useOutletContext<{ currentYear: number }>();
    const toast = useToast();
    const queryClient = useQueryClient();
    const location = useLocation();

    // Merge filters from props and navigation state
    const effectiveFilters = useMemo(() => {
        const stateFilters = location.state?.filters || {};
        return { ...initialFilters, ...stateFilters };
    }, [initialFilters, location.state]);

    const tableState = useTableManager(20, effectiveFilters);
    const canEdit = usePermission(PERMISSIONS.ENGINEERING);
    const [viewMode, setViewMode] = useState<'list' | 'dashboard'>('list');
    
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingRecord, setEditingRecord] = useState<QualityRecord | null>(null);

    const hasActiveFilters = useMemo(() => {
        return Object.keys(tableState.filters).length > 0 || !!tableState.searchQuery;
    }, [tableState.filters, tableState.searchQuery]);

    const { data: recordsData, save, remove, isLoading } = useStandardCRUD<QualityRecord, PaginatedResult<QualityRecord>>({
        queryKey: ['records', currentYear, tableState.page, tableState.searchQuery, tableState.filters, tableState.sort],
        fetcher: () => dbService.getPaginatedRecords({
            page: tableState.page,
            pageSize: tableState.pageSize,
            year: currentYear,
            query: tableState.searchQuery,
            ...tableState.filters,
            sortBy: tableState.sort?.key,
            sortOrder: tableState.sort?.order
        }),
        saver: dbService.saveRecord.bind(dbService),
        deleter: dbService.deleteRecord.bind(dbService),
        onSuccess: () => {
            setIsModalOpen(false);
            queryClient.invalidateQueries({ queryKey: ['dashboard_records'] });
        },
        invalidateKeys: [['dashboard_records']]
    });

    const { data: nextSerial = 1 } = useQuery({
        queryKey: ['nextSerial'],
        queryFn: () => dbService.getNextSerialNumber(),
        enabled: isModalOpen
    });

    if (!currentUser) {
        return (
            <div className="h-full flex flex-col items-center justify-center bg-slate-50 text-slate-400 p-8">
                <div className="w-16 h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center mb-4">
                    <Lock className="w-8 h-8 text-slate-300" />
                </div>
                <h3 className="text-lg font-bold text-slate-700 mb-1">{t('auth.loginTitle')}</h3>
            </div>
        );
    }

    const handleGenerateData = async () => {
        await generateEngineeringTestData(currentUser.username, currentYear);
        await refreshMetadata();
        queryClient.invalidateQueries({ queryKey: ['records'] });
        toast.success(t('msg.testDataGenerated'));
    };

    return (
        <div className="flex flex-col h-full bg-slate-50/50">
            <PageToolbar
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                searchQuery={tableState.searchQuery}
                onSearchChange={tableState.setSearch}
                hasActiveFilters={hasActiveFilters}
                onResetFilters={tableState.reset}
                actions={
                    <>
                        {canEdit && <Button variant="ghost" size="sm" icon={Zap} onClick={handleGenerateData} className="text-amber-500 hover:bg-amber-50" />}
                        <Button variant="primary" size="sm" icon={Plus} onClick={() => { setEditingRecord(null); setIsModalOpen(true); }}>{t('action.newIssue')}</Button>
                    </>
                }
            />

            <div className="flex-1 overflow-hidden relative">
                {isLoading && viewMode === 'list' && (
                    <div className="absolute inset-0 bg-white/80 z-10 flex items-center justify-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent"></div>
                    </div>
                )}
                
                {viewMode === 'list' ? (
                    <QualityTable 
                        records={recordsData?.data || []} 
                        onEdit={(r) => { setEditingRecord(r); setIsModalOpen(true); }}
                        currentPage={tableState.page}
                        totalItems={recordsData?.total || 0}
                        itemsPerPage={tableState.pageSize}
                        onPageChange={tableState.setPage}
                        filters={tableState.filters}
                        onFilter={tableState.setFilter}
                        sort={tableState.sort}
                        onSort={tableState.setSort}
                    />
                ) : (
                    <DashboardWrapper currentYear={currentYear} uniqueDepts={Array.from(new Set(departments.map(d => d.name)))} currentUser={currentUser} />
                )}
            </div>

            <RecordModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onSave={save} onDelete={remove} initialData={editingRecord} nextSerial={nextSerial} currentUser={currentUser} />
        </div>
    );
};

const DashboardWrapper: React.FC<{ currentYear: number, uniqueDepts: string[], currentUser: any }> = ({ currentYear, uniqueDepts, currentUser }) => {
    const { data = [] } = useQuery({
        queryKey: ['dashboard_records', currentYear],
        queryFn: () => dbService.getRecordsByYear(currentYear),
        enabled: !!currentUser
    });
    return (<div className="h-full overflow-y-auto scrollbar-thin"><Dashboard baseRecords={data} uniqueDepts={uniqueDepts} /></div>);
};
