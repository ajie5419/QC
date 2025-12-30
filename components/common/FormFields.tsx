
import React from 'react';

const baseInputClass = "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all bg-white text-slate-900 placeholder-gray-400 disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed";
const labelClass = "block text-xs font-medium text-gray-500 mb-1.5";

interface BaseFieldProps {
    label?: string;
    error?: string;
    className?: string;
    children?: React.ReactNode;
}

// Input
interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement>, BaseFieldProps {
    icon?: React.ReactNode;
}
export const FormInput = React.forwardRef<HTMLInputElement, FormInputProps>(({ label, error, className, icon, ...props }, ref) => (
    <div className={className}>
        {label && <label className={labelClass}>{label} {props.required && <span className="text-red-500">*</span>}</label>}
        <div className="relative">
            {icon && <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">{icon}</div>}
            <input 
                ref={ref} 
                className={`${baseInputClass} ${icon ? 'pl-9' : ''} ${error ? 'border-red-300 bg-red-50' : ''} ${props.readOnly ? 'bg-gray-50 text-gray-600' : ''}`} 
                {...props} 
            />
        </div>
        {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
));

// Textarea
interface FormTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement>, BaseFieldProps {}
export const FormTextarea = React.forwardRef<HTMLTextAreaElement, FormTextareaProps>(({ label, error, className, ...props }, ref) => (
    <div className={className}>
        {label && <label className={labelClass}>{label} {props.required && <span className="text-red-500">*</span>}</label>}
        <textarea 
            ref={ref} 
            className={`${baseInputClass} resize-none ${error ? 'border-red-300 bg-red-50' : ''}`} 
            {...props} 
        />
        {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
));

// Select
interface FormSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement>, BaseFieldProps {
    options?: { value: string | number; label: string }[];
}
export const FormSelect = React.forwardRef<HTMLSelectElement, FormSelectProps>(({ label, error, className, children, options, ...props }, ref) => (
    <div className={className}>
        {label && <label className={labelClass}>{label} {props.required && <span className="text-red-500">*</span>}</label>}
        <select 
            ref={ref} 
            className={`${baseInputClass} ${error ? 'border-red-300 bg-red-50' : ''}`} 
            {...props} 
        >
            {options ? options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>) : children}
        </select>
        {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
));
