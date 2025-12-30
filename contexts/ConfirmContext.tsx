
import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { Modal } from '../components/common/Modal';
import { AlertTriangle } from 'lucide-react';
import { useLanguage } from './LanguageContext';

interface ConfirmOptions {
    title?: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    type?: 'danger' | 'info';
}

interface ConfirmContextType {
    confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextType | undefined>(undefined);

export const useConfirm = () => {
    const context = useContext(ConfirmContext);
    if (!context) throw new Error('useConfirm must be used within ConfirmProvider');
    return context;
};

export const ConfirmProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const { t } = useLanguage();
    const [config, setConfig] = useState<ConfirmOptions | null>(null);
    const [resolveRef, setResolveRef] = useState<((val: boolean) => void) | null>(null);

    const confirm = useCallback((options: ConfirmOptions) => {
        return new Promise<boolean>((resolve) => {
            setConfig(options);
            setResolveRef(() => resolve);
        });
    }, []);

    const handleClose = (value: boolean) => {
        if (resolveRef) resolveRef(value);
        setConfig(null);
        setResolveRef(null);
    };

    return (
        <ConfirmContext.Provider value={{ confirm }}>
            {children}
            {config && (
                <Modal
                    isOpen={true}
                    onClose={() => handleClose(false)}
                    title={config.title || t('common.attention')}
                    maxWidth="max-w-md"
                    className="z-[200]"
                    footer={
                        <div className="flex justify-end gap-3 w-full">
                            <button 
                                onClick={() => handleClose(false)}
                                className="px-6 py-2 rounded-lg border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50 transition-all"
                            >
                                {config.cancelText || t('action.cancel')}
                            </button>
                            <button 
                                onClick={() => handleClose(true)}
                                className={`px-8 py-2 rounded-lg text-sm font-bold text-white shadow-sm transition-all ${config.type === 'danger' ? 'bg-red-600 hover:bg-red-700' : 'bg-slate-900 hover:bg-slate-800'}`}
                            >
                                {config.confirmText || t('common.confirm')}
                            </button>
                        </div>
                    }
                >
                    <div className="flex items-start gap-4">
                        <div className={`p-2 rounded-full flex-shrink-0 ${config.type === 'danger' ? 'bg-red-50 text-red-500' : 'bg-blue-50 text-blue-500'}`}>
                            <AlertTriangle className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-slate-600 text-sm leading-relaxed whitespace-pre-wrap font-medium">{config.message}</p>
                        </div>
                    </div>
                </Modal>
            )}
        </ConfirmContext.Provider>
    );
};
