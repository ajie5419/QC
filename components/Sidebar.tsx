import React, { useState, useEffect } from 'react';
import { 
    Database, Globe, Layers, FileText, Wrench, LifeBuoy, 
    ClipboardCheck, PenTool, BarChart4, BookOpen, Package, 
    Building, Truck, User as UserIcon, LogOut, LogIn, ChevronRight, 
    Languages, Calendar, Settings, Server, WifiOff, ChevronLeft
} from 'lucide-react';
import { User } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { dbService } from '../services/db';

export const NAV_ITEMS = [
    { id: 'global', icon: Globe, color: 'text-rose-600', labelKey: 'nav.global' },
    { id: 'planning', icon: Layers, color: 'text-slate-600', labelKey: 'nav.planning' }, 
    { id: 'daily_report', icon: FileText, color: 'text-cyan-600', labelKey: 'nav.daily_report' },
    { id: 'engineering', icon: Wrench, color: 'text-blue-600', labelKey: 'nav.engineering' },
    { id: 'aftersales', icon: LifeBuoy, color: 'text-green-600', labelKey: 'nav.aftersales' },
    { id: 'inspection', icon: ClipboardCheck, color: 'text-teal-600', labelKey: 'nav.inspection' },
    { id: 'tools', icon: PenTool, color: 'text-pink-600', labelKey: 'nav.tools' },
    { id: 'loss', icon: BarChart4, color: 'text-red-600', labelKey: 'nav.loss' },
    { id: 'kb', icon: BookOpen, color: 'text-purple-600', labelKey: 'nav.kb' },
];

interface SidebarProps {
    isOpen: boolean;
    activeModule: string;
    currentUser: User | null;
    onToggle: () => void;
    onNavigate: (id: string) => void;
    onOpenOrderManager: () => void;
    onOpenDeptManager: () => void;
    onOpenSupplierManager: () => void;
    onOpenUserManager: () => void;
    onOpenAuth: () => void;
    onLogout: () => void;
    onChangePassword: () => void;
    currentYear: number;
    onYearChange: (year: number) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
    isOpen, activeModule, currentUser, onToggle, onNavigate,
    onOpenOrderManager, onOpenDeptManager, onOpenSupplierManager, onOpenUserManager,
    onOpenAuth, onLogout, onChangePassword, currentYear, onYearChange
}) => {
    const { t, language, setLanguage } = useLanguage();
    const [dbStatus, setDbStatus] = useState<'Online' | 'Offline' | 'Checking'>('Checking');

    useEffect(() => {
        const check = async () => {
            const isConnected = await dbService.checkConnection();
            setDbStatus(isConnected ? 'Online' : 'Offline');
        };
        check();
        const interval = setInterval(check, 10000); // 生产环境：每10秒检查一次网络
        return () => clearInterval(interval);
    }, []);

    // Only show current year as requested
    const years = [new Date().getFullYear()];

    return (
        <aside className={`bg-white border-r border-gray-100 flex flex-col transition-all duration-300 shadow-[4px_0_24px_rgba(0,0,0,0.02)] ${isOpen ? 'w-[184px]' : 'w-20'} shrink-0 z-50 print:hidden relative`}>
            
            {/* LOGO AREA */}
            <div className="h-20 flex items-center justify-between px-4 border-b border-gray-50 overflow-hidden">
                <div className={`flex items-center gap-1 transition-all duration-300 ${!isOpen ? 'justify-center w-full' : ''}`}>
                    {/* Logo Graphic - Local Image Reference - Resized to exactly 60px */}
                    <div className="w-[60px] h-[60px] shrink-0 flex items-center justify-center">
                        <img 
                            src="/logo.png" 
                            alt="TOLIAN Logo" 
                            className="w-full h-full object-contain drop-shadow-sm"
                            onError={(e) => {
                                // Fallback if image not found
                                e.currentTarget.style.display = 'none';
                                e.currentTarget.parentElement!.innerHTML = '<div class="w-[60px] h-[60px] rounded-full bg-blue-600 flex items-center justify-center text-white font-black text-xs">TL</div>';
                            }}
                        />
                    </div>
                    
                    {isOpen && (
                        <div className="animate-in fade-in slide-in-from-left-2 overflow-hidden">
                            <h1 className="text-xl font-black text-[#004098] tracking-tight leading-none mb-0.5 truncate" style={{ fontFamily: 'Arial Black, sans-serif' }}>
                                T<span className="text-red-600">O</span>LIAN
                            </h1>
                            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest whitespace-nowrap truncate">天业通联质量卫士</p>
                        </div>
                    )}
                </div>
                {isOpen && (
                    <button onClick={onToggle} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-slate-50 rounded-lg text-slate-300 hover:text-slate-600 transition-colors">
                        <ChevronLeft className="w-4 h-4" />
                    </button>
                )}
            </div>
            
            {!isOpen && (
                <div className="flex justify-center py-2 border-b border-gray-50">
                    <button onClick={onToggle} className="p-1.5 hover:bg-slate-50 rounded-lg text-slate-300 hover:text-slate-600 transition-colors">
                        <ChevronRight className="w-4 h-4" />
                    </button>
                </div>
            )}

            {/* STATUS & YEAR */}
            <div className="p-3">
                <div className={`bg-slate-50 border border-slate-100 rounded-xl p-3 flex flex-col gap-2 ${!isOpen && 'items-center'}`}>
                    <div className={`flex items-center justify-between w-full ${!isOpen && 'hidden'}`}>
                        <span className="text-[10px] font-black text-slate-400 uppercase flex items-center gap-2"><Calendar className="w-3.5 h-3.5" /> {t('common.fiscalYear')}</span>
                        <select value={currentYear} onChange={(e) => onYearChange(parseInt(e.target.value))} className="text-xs font-black text-slate-800 bg-transparent outline-none cursor-pointer">
                            {years.map(y => <option key={y} value={y}>{y}</option>)}
                        </select>
                    </div>
                    {isOpen && <div className="h-px bg-slate-200/50"></div>}
                    <div className={`flex items-center justify-between w-full ${!isOpen && 'justify-center'}`}>
                        {isOpen && <span className="text-[10px] font-black text-slate-400 uppercase flex items-center gap-2">{dbStatus === 'Offline' ? <WifiOff className="w-3.5 h-3.5 text-red-500"/> : <Server className="w-3.5 h-3.5 text-green-500"/>} {t('common.systemStatus')}</span>}
                        <div className={`px-2 py-0.5 rounded-full flex items-center gap-1.5 ${dbStatus === 'Online' ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
                            <span className="relative flex h-2 w-2">
                                {dbStatus === 'Online' && <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 bg-green-400"></span>}
                                <span className={`relative inline-flex rounded-full h-2 w-2 ${dbStatus === 'Online' ? 'bg-green-500' : 'bg-red-500'}`}></span>
                            </span>
                            {isOpen && <span className="text-[10px] font-black uppercase">{dbStatus}</span>}
                        </div>
                    </div>
                </div>
            </div>

            {/* NAV */}
            <div className="flex-1 overflow-y-auto px-3 space-y-1 scrollbar-none py-2">
                <div className="mb-4">
                    {isOpen && <h3 className="px-3 mb-2 text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">{t('nav.modules')}</h3>}
                    {NAV_ITEMS.map(item => (
                        <button key={item.id} onClick={() => onNavigate(item.id)} className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all group ${activeModule === item.id ? 'bg-slate-900 text-white shadow-xl shadow-slate-200' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'} ${!isOpen && 'justify-center px-0'}`} title={t(item.labelKey)}>
                            <item.icon className={`w-5 h-5 shrink-0 ${activeModule === item.id ? 'text-white' : item.color}`} />
                            {isOpen && <span className="truncate">{t(item.labelKey)}</span>}
                        </button>
                    ))}
                </div>

                <div>
                    {isOpen && <h3 className="px-3 mb-2 text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">{t('nav.masterData')}</h3>}
                    {[
                        { id: 'orders', icon: Package, color: 'text-blue-500', action: onOpenOrderManager, label: t('nav.orders') },
                        { id: 'depts', icon: Building, color: 'text-purple-500', action: onOpenDeptManager, label: t('nav.depts') },
                        { id: 'suppliers', icon: Truck, color: 'text-orange-500', action: onOpenSupplierManager, label: t('nav.suppliers') },
                        { id: 'settings', icon: Settings, color: 'text-slate-500', action: onOpenUserManager, label: t('action.settings') }
                    ].map(m => (
                        <button key={m.id} onClick={m.action} className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-50 transition-all ${!isOpen && 'justify-center px-0'}`} title={m.label}>
                            <m.icon className={`w-5 h-5 shrink-0 ${m.color}`} />
                            {isOpen && <span className="truncate">{m.label}</span>}
                        </button>
                    ))}
                </div>
            </div>

            {/* FOOTER */}
            <div className="p-3 border-t border-gray-50 bg-slate-50/50 space-y-1">
                <button onClick={() => setLanguage(language === 'zh' ? 'en' : 'zh')} className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-white transition-all ${!isOpen && 'justify-center px-0'}`}>
                    <Languages className="w-4 h-4 text-blue-400" />
                    {isOpen && <span>{language === 'zh' ? 'English' : '中文'}</span>}
                </button>

                {currentUser ? (
                    <div className={`flex items-center gap-2 px-2 py-2 ${!isOpen && 'justify-center'}`}>
                        <div className="w-8 h-8 rounded-xl bg-slate-900 flex items-center justify-center text-white shrink-0 cursor-pointer shadow-md" onClick={onChangePassword}><UserIcon className="w-4 h-4" /></div>
                        {isOpen && (
                            <>
                                <div className="flex-1 overflow-hidden">
                                    <div className="text-xs font-black text-slate-800 truncate leading-none">{currentUser.username}</div>
                                    <div className="text-[10px] text-slate-400 font-bold uppercase mt-1 truncate">{currentUser.role}</div>
                                </div>
                                <button onClick={onLogout} className="p-1.5 text-slate-300 hover:text-red-500 transition-colors"><LogOut className="w-4 h-4" /></button>
                            </>
                        )}
                    </div>
                ) : (
                    <button onClick={onOpenAuth} className="w-full py-2.5 bg-slate-900 text-white rounded-xl text-xs font-black shadow-lg shadow-slate-100 flex items-center justify-center gap-2 transition-all hover:bg-slate-800 active:scale-95"><LogIn className="w-4 h-4" /> {isOpen && t('action.login')}</button>
                )}
            </div>
        </aside>
    );
};