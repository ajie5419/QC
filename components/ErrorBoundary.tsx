
import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props { children: ReactNode; }
interface State { hasError: boolean; error: Error | null; }

export class ErrorBoundary extends Component<Props, State> {
    public state: State = { hasError: false, error: null };

    public static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error('Uncaught error:', error, errorInfo);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="flex flex-col items-center justify-center min-h-[400px] p-8 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                    <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mb-4">
                        <AlertTriangle className="w-8 h-8 text-red-500" />
                    </div>
                    <h2 className="text-xl font-bold text-slate-800 mb-2">组件加载异常</h2>
                    <p className="text-sm text-slate-500 mb-6 text-center max-w-md">
                        抱歉，该功能模块在处理数据时遇到了预期外的错误。您可以尝试刷新页面或联系系统管理员。
                    </p>
                    <button 
                        onClick={() => window.location.reload()}
                        className="flex items-center gap-2 px-6 py-2.5 bg-slate-900 text-white rounded-lg font-bold shadow-lg hover:bg-slate-800 transition-all active:scale-95"
                    >
                        <RefreshCw className="w-4 h-4" /> 刷新系统
                    </button>
                    {process.env.NODE_ENV === 'development' && (
                        <pre className="mt-8 p-4 bg-white border rounded-lg text-[10px] text-red-400 overflow-auto max-w-full">
                            {this.state.error?.toString()}
                        </pre>
                    )}
                </div>
            );
        }
        // Fix: In class components, props are accessed via this.props
        // Cast this to any to avoid TS error 'Property props does not exist on type ErrorBoundary' if inference fails
        return (this as any).props.children;
    }
}
