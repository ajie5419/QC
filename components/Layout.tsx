
import React, { useState, useCallback, Suspense } from 'react';
import * as ReactRouterDOM from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';
import { Menu, Loader2 } from 'lucide-react';
import { UserManager } from './UserManager';
import { DeptManager } from './DeptManager';
import { SupplierManager } from './SupplierManager';
import { OrderManager } from './OrderManager';
import { Order360Modal } from './Order360Modal';
import { AuthModal } from './AuthModal';
import { ChangePasswordModal } from './ChangePasswordModal';
import { useToast } from './Toast';

const { Outlet, useNavigate, useLocation } = ReactRouterDOM;

// 局部加载占位符
const ContentLoader = () => (
    <div className="flex-1 flex items-center justify-center bg-white/50 backdrop-blur-[2px] animate-in fade-in duration-300">
        <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-10 h-10 text-slate-300 animate-spin" />
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Loading Module...</span>
        </div>
    </div>
);

export const Layout: React.FC = () => {
    const { t } = useLanguage();
    const app = useApp();
    const navigate = useNavigate();
    const location = useLocation();
    const toast = useToast();

    const { currentUser, logout, login, refreshMetadata, order360Target, setOrder360Target } = app;

    const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth >= 1024);
    
    const [isOrderManagerOpen, setIsOrderManagerOpen] = useState(false);
    const [isDeptManagerOpen, setIsDeptManagerOpen] = useState(false);
    const [isSupplierManagerOpen, setIsSupplierManagerOpen] = useState(false);
    const [isUserManagerOpen, setIsUserManagerOpen] = useState(false);
    const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
    const [isChangePwOpen, setIsChangePwOpen] = useState(false);
    
    const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
    const activeModule = location.pathname === '/' ? 'global' : location.pathname.substring(1);

    const handleLogout = () => {
        logout();
        toast.info(t('msg.logoutSuccess'));
        navigate('/');
    };

    const toggleSidebar = () => setIsSidebarOpen(prev => !prev);

    const handleView360 = useCallback((orderNo: string) => {
        if (typeof setOrder360Target === 'function') {
            setOrder360Target(orderNo);
        }
    }, [setOrder360Target]);

    return (
        <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
            <Sidebar 
                isOpen={isSidebarOpen} 
                activeModule={activeModule} 
                currentUser={currentUser}
                onToggle={toggleSidebar}
                onNavigate={(path) => { 
                    navigate(path === 'global' ? '/' : `/${path}`); 
                    if (window.innerWidth < 1024) setIsSidebarOpen(false); 
                }}
                onOpenOrderManager={() => setIsOrderManagerOpen(true)}
                onOpenDeptManager={() => setIsDeptManagerOpen(true)}
                onOpenSupplierManager={() => setIsSupplierManagerOpen(true)}
                onOpenUserManager={() => setIsUserManagerOpen(true)}
                onOpenAuth={() => setIsAuthModalOpen(true)}
                onLogout={handleLogout}
                onChangePassword={() => setIsChangePwOpen(true)}
                currentYear={currentYear} 
                onYearChange={setCurrentYear}
            />

            <div className="flex-1 flex flex-col min-w-0 bg-white relative overflow-hidden transition-all duration-300">
                <div className={`${isSidebarOpen ? 'md:hidden' : 'flex'} p-4 border-b items-center justify-between bg-white shrink-0`}>
                    <button 
                        onClick={toggleSidebar}
                        className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                    >
                        <Menu className="w-6 h-6 text-slate-600"/>
                    </button>
                    <span className="font-bold text-slate-800">{t(`nav.${activeModule}`)}</span>
                    <div className="w-10"></div>
                </div>

                <div className="flex-1 overflow-hidden relative flex flex-col">
                    <Suspense fallback={<ContentLoader />}>
                        <Outlet context={{ currentYear }} />
                    </Suspense>
                </div>

                <footer className="bg-white border-t border-gray-100 px-6 py-2 text-[10px] text-slate-400 flex justify-between items-center shrink-0 print:hidden">
                    <div className="flex items-center gap-3">
                        <span>© 2025 QualityGuard Pro</span>
                        <div className="w-px h-3 bg-slate-200"></div>
                        <span className="font-mono">v2.2.1</span>
                    </div>
                </footer>
            </div>

            {/* Global Modals */}
            <OrderManager isOpen={isOrderManagerOpen} onClose={() => { setIsOrderManagerOpen(false); refreshMetadata(); }} currentUser={currentUser} onView360={handleView360} />
            <Order360Modal isOpen={!!order360Target} onClose={() => typeof setOrder360Target === 'function' && setOrder360Target(null)} orderNumber={order360Target} />
            <DeptManager isOpen={isDeptManagerOpen} onClose={() => { setIsDeptManagerOpen(false); refreshMetadata(); }} currentUser={currentUser} />
            <SupplierManager isOpen={isSupplierManagerOpen} onClose={() => { setIsSupplierManagerOpen(false); refreshMetadata(); }} currentUser={currentUser} />
            <UserManager isOpen={isUserManagerOpen} onClose={() => setIsUserManagerOpen(false)} currentUser={currentUser} />
            <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} onLoginSuccess={(u) => { login(u); toast.success(t('msg.loginSuccess')); }} />
            <ChangePasswordModal isOpen={isChangePwOpen} onClose={() => setIsChangePwOpen(false)} currentUser={currentUser} />
        </div>
    );
};
