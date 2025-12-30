
import React from 'react';
import { LucideIcon, ArrowRight } from 'lucide-react';

// --- Stat Card ---
interface StatCardProps {
    title: string;
    value: string | number;
    subValue?: string;
    icon: LucideIcon;
    color?: 'blue' | 'green' | 'red' | 'orange' | 'purple' | 'rose';
    onClick?: () => void;
    className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({ 
    title, value, subValue, icon: Icon, color = 'blue', onClick, className = '' 
}) => {
    const colorStyles = {
        blue: 'bg-blue-50 text-blue-600 border-blue-100 group-hover:bg-blue-100',
        green: 'bg-green-50 text-green-600 border-green-100 group-hover:bg-green-100',
        red: 'bg-red-50 text-red-600 border-red-100 group-hover:bg-red-100',
        orange: 'bg-orange-50 text-orange-600 border-orange-100 group-hover:bg-orange-100',
        purple: 'bg-purple-50 text-purple-600 border-purple-100 group-hover:bg-purple-100',
        rose: 'bg-rose-50 text-rose-600 border-rose-100 group-hover:bg-rose-100',
    };

    const textColors = {
        blue: 'text-blue-700',
        green: 'text-green-700',
        red: 'text-red-700',
        orange: 'text-orange-700',
        purple: 'text-purple-700',
        rose: 'text-rose-700',
    };

    return (
        <div 
            onClick={onClick}
            className={`bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between transition-all group ${onClick ? 'cursor-pointer hover:shadow-md hover:border-blue-300' : ''} ${className}`}
        >
            <div className="flex justify-between items-start mb-2">
                <div className={`p-2 rounded-lg transition ${colorStyles[color]}`}>
                    <Icon className="w-5 h-5" />
                </div>
                {onClick && <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition-transform group-hover:translate-x-1" />}
            </div>
            <div>
                <div className={`text-2xl font-black ${onClick ? 'group-hover:' + textColors[color] : 'text-slate-800'}`}>
                    {value}
                </div>
                <div className="text-xs text-slate-500 font-medium uppercase tracking-wide flex justify-between items-center">
                    {title}
                    {subValue && <span className="opacity-70 normal-case">{subValue}</span>}
                </div>
            </div>
        </div>
    );
};

// --- Chart Container ---
interface ChartCardProps {
    title: string;
    icon?: LucideIcon;
    children: React.ReactNode;
    action?: React.ReactNode;
    className?: string;
}

export const ChartCard: React.FC<ChartCardProps> = ({ title, icon: Icon, children, action, className = '' }) => {
    return (
        <div className={`bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col ${className}`}>
            <div className="flex items-center justify-between mb-6">
                <h3 className="text-base font-bold text-slate-700 flex items-center gap-2">
                    {Icon && <Icon className="w-5 h-5 text-slate-400" />} {title}
                </h3>
                {action}
            </div>
            <div className="flex-1 overflow-hidden">
                {children}
            </div>
        </div>
    );
};

// --- Progress Bar Item (for lists) ---
interface ProgressItemProps {
    label: string;
    value: string | number;
    subLabel?: string;
    percent: number;
    color?: string; // Tailwind bg class
}

export const ProgressItem: React.FC<ProgressItemProps> = ({ label, value, subLabel, percent, color = 'bg-blue-500' }) => (
    <div className="group">
        <div className="flex justify-between text-xs mb-1.5">
            <span className="font-bold text-slate-700 truncate pr-2" title={label}>{label}</span>
            <div className="flex gap-2 items-center">
                <span className="text-slate-500 font-medium">{value}</span>
                {subLabel && <span className="text-slate-400 font-mono text-[10px]">{subLabel}</span>}
            </div>
        </div>
        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-1000 ${color}`} style={{ width: `${Math.min(percent, 100)}%` }}></div>
        </div>
    </div>
);
