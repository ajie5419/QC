
import { useState, useCallback } from 'react';
import { useToast } from '../components/Toast';

interface FormOptions<T> {
    onSave: (data: T) => Promise<any>;
    initialData?: Partial<T>;
    validate?: (data: Partial<T>) => string | null;
}

export function useQualityForm<T extends { id: string; version?: number }>(options: FormOptions<T>) {
    const [formData, setFormData] = useState<Partial<T>>(options.initialData || {});
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const toast = useToast();

    const updateField = useCallback((name: keyof T, value: any) => {
        setFormData(prev => ({ ...prev, [name]: value }));
        setError(null);
    }, []);

    const submit = async () => {
        if (isSaving) return;
        
        const validationError = options.validate?.(formData);
        if (validationError) {
            setError(validationError);
            return;
        }

        setIsSaving(true);
        setError(null);
        try {
            await options.onSave(formData as T);
            return true;
        } catch (err: any) {
            if (err.message === 'CONCURRENCY_CONFLICT') {
                setError("数据已被他人修改。请关闭并重新打开窗口。");
                toast.error("并发冲突");
            } else {
                setError(err.message || "提交失败");
            }
            return false;
        } finally {
            setIsSaving(false);
        }
    };

    return {
        formData,
        setFormData,
        updateField,
        isSaving,
        error,
        setError,
        submit
    };
}
