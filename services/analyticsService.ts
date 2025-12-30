
import { QualityRecord, AfterSalesRecord, InspectionRecord, DFMEARecord, Order } from '../types';
import { MANUFACTURING_PROCESSES } from '../constants/options';
import { getMonthKey } from '../utils/dateUtils';

/**
 * AnalyticsService
 * Pure business logic layer for data aggregation, statistics, and risk assessment.
 */
export const analyticsService = {

    /**
     * Calculates global health statistics for the Global Dashboard.
     */
    calculateGlobalStats: (
        eng: QualityRecord[],
        as: AfterSalesRecord[],
        insp: InspectionRecord[],
        dfmea: DFMEARecord[],
        currentYear: number
    ) => {
        const engOpen = eng.filter(r => r.status === 'Open');
        
        // Fix: After Sales has multiple active statuses (New, In Progress, etc.), so check for !== 'Closed'
        const asOpenList = as.filter(r => r.claimStatus !== 'Closed');
        
        const inspIssues = insp.filter(r => r.category === 'Incoming' && (r.docStatus === '无' || r.docStatus === 'Missing' || r.docStatus === 'No'));
        const dfmeaOpen = dfmea.filter(r => r.status === 'Open');
        
        // Fix: Only count DFMEA as High Risk if it is OPEN. Closed/Archived items are resolved/historical.
        const dfmeaHighRisk = dfmea.filter(r => r.rpn >= 100 && r.status === 'Open');
        
        const totalActiveClaims = eng.filter(r => r.status === 'Open' && r.isClaim).length + as.filter(r => r.claimStatus !== 'Closed' && r.isClaim).length;
        const totalActive = engOpen.length + asOpenList.length + inspIssues.length + dfmeaOpen.length;

        // Generate Critical List (Priority Logic)
        // TYPE standard: eng, as, insp, dfmea
        const criticalList = [
            ...dfmeaHighRisk.map(r => ({ type: 'dfmea', id: r.id, title: `High Risk (RPN ${r.rpn}): ${r.failureMode}`, date: r.createdAt, priority: 'High', link: 'planning' })),
            ...asOpenList.map(r => ({ type: 'aftersales', id: r.id, title: `[${r.claimStatus}] ${r.issueDescription}`, date: r.occurDate, priority: 'Med', link: 'aftersales' })),
            ...engOpen.map(r => ({ type: 'engineering', id: r.id, title: `${r.orderNumber} - ${r.description}`, date: r.date, priority: 'Med', link: 'engineering' })),
            ...inspIssues.map(r => ({ type: 'inspection', id: r.id, title: `No Docs: ${r.supplierName} - ${r.itemName}`, date: r.date, priority: 'Low', link: 'inspection' }))
        ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 10);

        // Process Monitor Logic (Inactive Detection)
        const isCurrentYear = new Date().getFullYear() === currentYear;
        let inactiveProcesses: any[] = [];

        if (isCurrentYear) {
            const processLastEntry: Record<string, string> = {};
            insp.forEach(r => {
                if (r.category === 'Manufacturing' && r.processName && r.date) {
                    if (!processLastEntry[r.processName] || r.date > processLastEntry[r.processName]) {
                        processLastEntry[r.processName] = r.date;
                    }
                }
            });
            
            const today = new Date();
            const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
            const yesterdayStr = yesterday.toISOString().split('T')[0];
            
            inactiveProcesses = MANUFACTURING_PROCESSES.filter(p => {
                const lastDate = processLastEntry[p];
                return !lastDate || lastDate < yesterdayStr;
            }).map(p => ({
                process: p,
                lastDate: processLastEntry[p] || 'No Record',
                daysInactive: processLastEntry[p] ? Math.floor((today.getTime() - new Date(processLastEntry[p]).getTime()) / (1000 * 60 * 60 * 24)) : '>30'
            }));
        }

        return {
            engOpenCount: engOpen.length,
            asOpenCount: asOpenList.length,
            totalActiveClaims,
            inspIssueCount: inspIssues.length,
            dfmeaOpenCount: dfmeaOpen.length,
            dfmeaHighRiskCount: dfmeaHighRisk.length,
            totalActive,
            criticalList,
            inactiveProcesses,
            isCurrentYear
        };
    },

    /**
     * Calculates Project Overview progress based on orders and inspections.
     */
    calculateProjectOverview: (orders: Order[], inspections: InspectionRecord[]) => {
        const inProcess: any[] = [];
        const notStarted: any[] = [];
        const completed: any[] = [];

        orders.forEach(order => {
            const related = inspections.filter(r => r.orderNumber === order.orderNumber);
            const mfg = related.filter(r => r.category === 'Manufacturing');
            const isShipping = related.some(r => r.category === 'Shipping');
            
            const totalProcs = MANUFACTURING_PROCESSES.length;
            const completedProcs = new Set(mfg.map(r => r.processName)).size;
            const progress = Math.min(Math.round((completedProcs / totalProcs) * 100), 100);

            const projectData = { 
                ...order, 
                progress,
                lastUpdate: related.length > 0 ? related.sort((a,b) => b.date.localeCompare(a.date))[0].date : 'N/A'
            };

            if (isShipping || progress >= 100) completed.push(projectData);
            else if (related.length > 0) inProcess.push(projectData);
            else notStarted.push(projectData);
        });

        return { inProcess, notStarted, completed };
    },

    /**
     * Calculates Financial Loss Metrics for Loss Dashboard.
     */
    calculateLossMetrics: (eng: QualityRecord[], as: AfterSalesRecord[]) => {
        const internalLoss = eng.reduce((sum, r) => sum + Number(r.lossAmount || 0), 0);
        const externalLoss = as.reduce((sum, r) => sum + Number(r.qualityLoss || 0), 0);
        const totalLoss = internalLoss + externalLoss;
        const internalShare = totalLoss > 0 ? (internalLoss / totalLoss) * 100 : 0;
        const externalShare = totalLoss > 0 ? (externalLoss / totalLoss) * 100 : 0;

        const engClaims = eng.filter(r => r.isClaim);
        const asClaims = as.filter(r => r.isClaim);
        const totalClaimCount = engClaims.length + asClaims.length;
        const totalClaimAmount = engClaims.reduce((s, r) => s + Number(r.lossAmount || 0), 0) + 
                                 asClaims.reduce((s, r) => s + Number(r.actualClaim || 0), 0);

        return { internalLoss, externalLoss, totalLoss, internalShare, externalShare, totalClaimCount, totalClaimAmount };
    },

    /**
     * Generates Monthly Trend Data for Loss Dashboard.
     */
    calculateLossTrends: (eng: QualityRecord[], as: AfterSalesRecord[]) => {
        const data: Record<string, { internal: number; external: number }> = {};

        eng.forEach(r => {
            const month = getMonthKey(r.date);
            if (month) {
                if (!data[month]) data[month] = { internal: 0, external: 0 };
                data[month].internal += Number(r.lossAmount || 0);
            }
        });

        as.forEach(r => {
            const month = getMonthKey(r.occurDate || r.createdAt);
            if (month) {
                if (!data[month]) data[month] = { internal: 0, external: 0 };
                data[month].external += Number(r.qualityLoss || 0);
            }
        });

        const monthlyTrend = Object.entries(data)
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([month, val]) => ({ month, ...val }));
        
        const maxMonthlyLoss = Math.max(1, ...monthlyTrend.map(m => m.internal + m.external));

        return { monthlyTrend, maxMonthlyLoss };
    },

    /**
     * Calculates Department Ranking for Loss Dashboard.
     */
    calculateDeptRanking: (eng: QualityRecord[], as: AfterSalesRecord[], totalLoss: number) => {
        const ranking: Record<string, number> = {};
        eng.forEach(r => {
            const dept = r.responsibleDepartment || 'Unassigned';
            ranking[dept] = (ranking[dept] || 0) + Number(r.lossAmount || 0);
        });
        as.forEach(r => {
            const dept = r.respDept || 'Unassigned';
            ranking[dept] = (ranking[dept] || 0) + Number(r.qualityLoss || 0);
        });
        return Object.entries(ranking)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8)
            .map(([name, value]) => ({ 
                name, 
                value,
                percent: totalLoss > 0 ? (value / totalLoss) * 100 : 0
            }));
    }
};
