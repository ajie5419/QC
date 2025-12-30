
import React from 'react';
import { Loader2, LucideIcon } from 'lucide-react';
import { twMerge } from 'tailwind-merge';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: ButtonVariant;
    size?: ButtonSize;
    icon?: LucideIcon;
    isLoading?: boolean;
    loadingText?: string;
}

const VARIANTS: Record<ButtonVariant, string> = {
    primary: 'bg-slate-900 text-white hover:bg-slate-800 shadow-sm active:scale-95 border border-transparent',
    secondary: 'bg-white text-slate-700 border border-gray-300 hover:bg-gray-50 shadow-sm active:scale-95',
    danger: 'bg-red-50 text-red-600 border border-red-100 hover:bg-red-100 active:scale-95',
    ghost: 'bg-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100',
    outline: 'bg-transparent border border-slate-200 text-slate-600 hover:border-slate-400'
};

const SIZES: Record<ButtonSize, string> = {
    xs: 'px-2 py-1 text-xs rounded',
    sm: 'px-3 py-1.5 text-xs font-bold rounded-lg',
    md: 'px-4 py-2 text-sm font-bold rounded-lg',
    lg: 'px-6 py-3 text-base font-bold rounded-xl'
};

export const Button: React.FC<ButtonProps> = ({ 
    variant = 'primary', 
    size = 'md', 
    icon: Icon, 
    isLoading, 
    loadingText, 
    className, 
    children, 
    disabled, 
    ...props 
}) => {
    return (
        <button 
            className={twMerge(
                'flex items-center justify-center gap-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100',
                VARIANTS[variant],
                SIZES[size],
                className
            )}
            disabled={disabled || isLoading}
            {...props}
        >
            {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
            {!isLoading && Icon && <Icon className="w-4 h-4" />}
            {isLoading && loadingText ? loadingText : children}
        </button>
    );
};
