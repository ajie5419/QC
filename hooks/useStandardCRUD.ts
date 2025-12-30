
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '../components/Toast';
import { useLanguage } from '../contexts/LanguageContext';
import { useConfirm } from '../contexts/ConfirmContext';

interface StandardCRUDOptions<T, R> {
    queryKey: any[];
    fetcher: () => Promise<R>;
    saver: (item: T) => Promise<any>;
    deleter: (id: string) => Promise<any>;
    onSuccess?: () => void;
    invalidateKeys?: any[][]; // Additional keys to invalidate
    enabled?: boolean;
}

export function useStandardCRUD<T, R = T[]>(options: StandardCRUDOptions<T, R>) {
    const { t } = useLanguage();
    const toast = useToast();
    const { confirm } = useConfirm();
    const queryClient = useQueryClient();

    // 1. Data Fetching
    const query = useQuery<R>({
        queryKey: options.queryKey,
        queryFn: options.fetcher,
        placeholderData: (prev) => prev,
        enabled: options.enabled !== false,
        retry: (failureCount, error: any) => {
            if (error?.message === 'UNAUTHORIZED') return false;
            return failureCount < 2;
        }
    });

    const invalidate = () => {
        queryClient.invalidateQueries({ queryKey: options.queryKey });
        if (options.invalidateKeys) {
            options.invalidateKeys.forEach(key => queryClient.invalidateQueries({ queryKey: key }));
        }
    };

    // 2. Save Mutation
    const saveMutation = useMutation({
        mutationFn: options.saver,
        onSuccess: () => {
            invalidate();
            toast.success(t('msg.saved'));
            if (options.onSuccess) options.onSuccess();
        },
        onError: (err: any) => {
            if (err.message === 'UNAUTHORIZED') return;
            toast.error(err.message || t('msg.failed'));
        }
    });

    // 3. Delete Mutation (Internal)
    const deleteMutation = useMutation({
        mutationFn: options.deleter,
        onSuccess: () => {
            invalidate();
            toast.success(t('msg.deleted'));
            if (options.onSuccess) options.onSuccess();
        },
        onError: (err: any) => {
            if (err.message === 'UNAUTHORIZED') return;
            toast.error(err.message || t('msg.failed'));
        }
    });

    // 4. Wrapped Remove with Confirmation
    const remove = async (id: string) => {
        const ok = await confirm({
            title: t('action.confirmDelete'),
            message: t('msg.confirmDeleteMsg'),
            type: 'danger',
            confirmText: t('action.delete')
        });
        
        if (ok) {
            deleteMutation.mutate(id);
        }
    };

    return {
        data: query.data,
        isLoading: query.isLoading,
        isFetching: query.isFetching,
        error: query.error,
        save: saveMutation.mutate,
        saveAsync: saveMutation.mutateAsync,
        isSaving: saveMutation.isPending,
        remove, // This is now protected by confirmation
        isDeleting: deleteMutation.isPending
    };
}
