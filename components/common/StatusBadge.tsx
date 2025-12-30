
import React from 'react';
import { useLanguage } from '../../contexts/LanguageContext';

type StatusType = 'Open' | 'Closed' | 'Active' | 'Draft' | 'Completed' | 'Pending' | string;

interface StatusBadgeProps {
    status: StatusType;
    className?: string;
    size?: 'sm' | 'xs';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = "", size = 'xs' }) => {
    const { t } = useLanguage();
    let colorClass = 'bg-gray-100 text-gray-600 border-gray-200'; // Default

    const s = (status || '').toString();
    const sl = s.toLowerCase();

    if (sl === 'open' || sl === 'high' || sl === '无' || sl === 'missing') {
        colorClass = 'bg-red-50 text-red-600 border-red-100';
    } else if (sl === 'closed' || sl === 'completed' || sl === 'active' || sl === 'filled' || sl === '有' || sl === '合格') {
        colorClass = 'bg-green-50 text-green-600 border-green-100';
    } else if (sl === 'draft' || sl === 'pending') {
        colorClass = 'bg-slate-100 text-slate-500 border-slate-200';
    } else if (sl.includes('in warranty') || sl.includes('在保')) {
        colorClass = 'bg-teal-50 text-teal-600 border-teal-100';
    } else if (sl.includes('expired') || sl.includes('过保')) {
        colorClass = 'bg-orange-50 text-orange-600 border-orange-100';
    } else if (sl === 'archived' || sl === '已归档') {
        colorClass = 'bg-slate-50 text-slate-400 border-slate-200 decoration-slate-300';
    }

    const sizeClass = size === 'sm' ? 'px-2.5 py-0.5 text-sm' : 'px-2 py-0.5 text-[10px]';

    // Attempt translation of common statuses, fallback to original string
    // This handles cases like "Open" -> "打开" (via status.open)
    // Complex strings like "In Warranty" might need manual handling if not exact matches,
    // but cleaner to translate exact keys.
    let displayStatus = s;
    const translationKey = `status.${sl.replace(/\s+/g, '')}`; // e.g. status.inwarranty
    const translated = t(translationKey);
    
    // If t() returns key (meaning missing), try simple lookup or default to s
    if (translated !== translationKey) {
        displayStatus = translated;
    } else {
        // Fallback for simple common cases if key missing
        if (sl === 'open') displayStatus = t('status.open');
        else if (sl === 'closed') displayStatus = t('status.closed');
        else if (sl === 'archived') displayStatus = t('status.archived');
    }

    return (
        <span className={`inline-flex items-center justify-center rounded-full font-bold border uppercase tracking-wide ${colorClass} ${sizeClass} ${className}`}>
            {displayStatus}
        </span>
    );
};
