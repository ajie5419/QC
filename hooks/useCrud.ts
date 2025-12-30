
import { useState, useEffect, useCallback } from 'react';
import { useToast } from '../components/Toast';
import { useLanguage } from '../contexts/LanguageContext';
import { useConfirm } from '../contexts/ConfirmContext';

interface CrudOptions<T> {
    fetcher: () => Promise<T[]>;
    saver: (item: T) => Promise<any>;
    deleter: (id: string) => Promise<any>;
    initialData?: T[];
}

export function useCrud<T extends { id?: string; [key: string]: any }>(
    { fetcher, saver, deleter }: CrudOptions<T>, 
    deps: any[] = [],
    enabled: boolean = true
) {
    const [data, setData] = useState<T[]>([]);
    const [loading, setLoading] = useState(false);
    const toast = useToast();
    const { confirm } = useConfirm();
    const { t } = useLanguage();

    const loadData = useCallback(async () => {
        if (!enabled) return;
        setLoading(true);
        try {
            const result = await fetcher();
            setData(result);
        } catch (e) {
            console.error(e);
            toast.error(t('msg.failed'));
        } finally {
            setLoading(false);
        }
    }, [fetcher, t, enabled]);

    useEffect(() => {
        loadData();
    }, [loadData, ...deps]);

    const handleSave = async (item: T) => {
        try {
            await saver(item);
            await loadData();
            toast.success(t('msg.saved'));
            return true;
        } catch (e) {
            console.error(e);
            toast.error(t('msg.failed'));
            return false;
        }
    };

    const handleDelete = async (id: string) => {
        const ok = await confirm({
            title: t('action.confirmDelete'),
            message: t('msg.confirmDeleteMsg'),
            type: 'danger',
            confirmText: t('action.delete')
        });
        
        if (!ok) return false;
        
        try {
            await deleter(id);
            await loadData();
            toast.success(t('msg.deleted'));
            return true;
        } catch (e) {
            console.error(e);
            toast.error(t('msg.failed'));
            return false;
        }
    };

    return {
        data,
        loading,
        loadData,
        handleSave,
        handleDelete
    };
}
