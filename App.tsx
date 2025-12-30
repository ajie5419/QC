
import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';

// Contexts
import { AppProvider, useApp } from './contexts/AppContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { ConfirmProvider } from './contexts/ConfirmContext';
import { ToastProvider } from './components/Toast';

// Components
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';

// Lazy Components
const GlobalIssueDashboard = lazy(() => import('./components/GlobalIssueDashboard').then(m => ({ default: m.GlobalIssueDashboard })));
const EngineeringView = lazy(() => import('./components/EngineeringView').then(m => ({ default: m.EngineeringView })));
const QualityPlanningView = lazy(() => import('./components/QualityPlanningView').then(m => ({ default: m.QualityPlanningView })));
const DailyReportView = lazy(() => import('./components/DailyReportView').then(m => ({ default: m.DailyReportView })));
const AfterSalesView = lazy(() => import('./components/AfterSalesView').then(m => ({ default: m.AfterSalesView })));
const InspectionView = lazy(() => import('./components/InspectionView').then(m => ({ default: m.InspectionView })));
const LossDashboard = lazy(() => import('./components/LossDashboard').then(m => ({ default: m.LossDashboard })));
const QualityToolsView = lazy(() => import('./components/QualityToolsView').then(m => ({ default: m.QualityToolsView })));
const KnowledgeBaseView = lazy(() => import('./components/KnowledgeBaseView').then(m => ({ default: m.KnowledgeBaseView })));

// Constants
const ROUTE_PATHS = {
  HOME: '/',
  PLANNING: 'planning',
  DAILY_REPORT: 'daily_report',
  ENGINEERING: 'engineering',
  AFTERSALES: 'aftersales',
  INSPECTION: 'inspection',
  TOOLS: 'tools',
  LOSS: 'loss',
  KB: 'kb'
};

// Query Client Configuration
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 30,   // 30 minutes
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Loading Component
const PageLoader = () => (
  <div className="flex flex-col items-center justify-center h-full w-full bg-slate-50/50 backdrop-blur-sm min-h-[400px]">
    <Loader2 className="w-10 h-10 text-blue-600 animate-spin mb-3" />
    <span className="text-xs font-bold text-slate-400 uppercase tracking-widest animate-pulse">Loading Module...</span>
  </div>
);

// Internal Routes Component (Access to Context)
const AppRoutes = () => {
  // Use context to provide real data to components that require it
  const { orders } = useApp();

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path={ROUTE_PATHS.HOME} element={<Layout />}>
          <Route index element={<GlobalIssueDashboard />} />
          <Route path={ROUTE_PATHS.PLANNING} element={<QualityPlanningView />} />
          <Route path={ROUTE_PATHS.DAILY_REPORT} element={<DailyReportView orders={orders} />} />
          <Route path={ROUTE_PATHS.ENGINEERING} element={<EngineeringView />} />
          <Route path={ROUTE_PATHS.AFTERSALES} element={<AfterSalesView />} />
          <Route path={ROUTE_PATHS.INSPECTION} element={<InspectionView />} />
          <Route path={ROUTE_PATHS.TOOLS} element={<QualityToolsView />} />
          <Route path={ROUTE_PATHS.LOSS} element={<LossDashboard />} />
          <Route path={ROUTE_PATHS.KB} element={<KnowledgeBaseView />} />
          <Route path="*" element={<Navigate to={ROUTE_PATHS.HOME} replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
};

const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <AppProvider>
            <ConfirmProvider>
              <ToastProvider>
                <BrowserRouter>
                  <AppRoutes />
                </BrowserRouter>
              </ToastProvider>
            </ConfirmProvider>
          </AppProvider>
        </LanguageProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default App;
