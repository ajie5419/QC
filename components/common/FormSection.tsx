
import React from 'react';

interface FormSectionProps {
  title: string;
  color?: string; // Tailwind color class for the dot, e.g. "bg-blue-500"
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode; // Optional header action
}

export const FormSection: React.FC<FormSectionProps> = ({ title, color = "bg-slate-400", children, className = "", action }) => {
  return (
    <div className={`p-4 rounded-xl border border-slate-100 bg-slate-50/50 ${className}`}>
        <div className="flex justify-between items-center mb-3">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                <div className={`w-1.5 h-1.5 rounded-full ${color}`}></div> 
                {title}
            </h3>
            {action}
        </div>
        {children}
    </div>
  );
};
