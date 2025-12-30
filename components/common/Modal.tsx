import React, { useEffect } from 'react';
import { X, AlertCircle, Lock } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subTitle?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: string;
  footer?: React.ReactNode;
  className?: string;
  isReadOnly?: boolean;
  error?: string | null;
}

export const Modal: React.FC<ModalProps> = ({ 
  isOpen, onClose, title, subTitle, icon, children, 
  maxWidth = "max-w-4xl", footer, className = "",
  isReadOnly, error
}) => {
  const { t } = useLanguage();
  
  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : 'unset';
    return () => { document.body.style.overflow = 'unset'; };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Backdrop with higher contrast blur */}
      <div 
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Container */}
      <div 
        className={`relative flex flex-col w-full bg-white rounded-2xl shadow-2xl ${maxWidth} max-h-[90vh] transform transition-all animate-in zoom-in-95 duration-200 border border-slate-100 ${className}`}
        role="dialog"
        aria-modal="true"
      >
        
        {/* Header - Minimalist & Clean */}
        <div className="flex items-start justify-between px-6 py-5 border-b border-slate-100 shrink-0">
          <div className="flex gap-4 items-start overflow-hidden">
             {/* Icon - Low noise, flat style */}
             {icon && (
               <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 border border-slate-100 text-slate-600">
                  {/* Clone element to enforce size consistency if needed, or rely on parent */}
                  {React.isValidElement(icon) ? React.cloneElement(icon as React.ReactElement<any>, { className: "w-5 h-5" }) : icon}
               </div>
             )}
             <div className="min-w-0">
                <h2 className="text-lg font-bold leading-6 text-slate-900 truncate">{title}</h2>
                {subTitle && (
                  <p className="mt-1 text-xs font-medium text-slate-400 truncate">{subTitle}</p>
                )}
             </div>
          </div>
          
          {/* Close Button - Enhanced Interaction Area */}
          <button 
            onClick={onClose} 
            className="ml-4 flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-slate-200"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Banners - Subtle for ReadOnly, Bold for Error */}
        <div className="px-6 pt-6 -mb-2 space-y-3 empty:hidden">
            {isReadOnly && (
                <div className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm text-slate-500 animate-in slide-in-from-top-2">
                    <Lock className="w-4 h-4 shrink-0 text-slate-400"/> 
                    <span className="font-medium">{t('modal.readOnly')}</span>
                </div>
            )}
            {error && (
                <div className="flex items-center gap-3 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-600 animate-in slide-in-from-top-2">
                    <AlertCircle className="w-4 h-4 shrink-0"/> 
                    <span className="font-bold">{error}</span>
                </div>
            )}
        </div>

        {/* Body - Main Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6 text-slate-600 scrollbar-thin">
            {children}
        </div>

        {/* Footer - Unified Background */}
        {footer && (
            <div className="flex items-center justify-end gap-3 bg-slate-50/50 px-6 py-4 border-t border-slate-100 rounded-b-2xl shrink-0">
                {footer}
            </div>
        )}
      </div>
    </div>
  );
};