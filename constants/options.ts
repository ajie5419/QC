
// Centralized configuration for dropdowns and static data
// Removes hardcoding from individual components

// Raw values for Status. UI must translate these using t('status.[value]')
export const STATUS_VALUES = ['Open', 'Closed'];

// Business specific values - often treated as Data, but can be translated if needed
export const MANUFACTURING_PROCESSES = [
    '组对', '焊接', '装配', '组装', '下料', 
    '外观', '拼装', '机加', '打砂', '喷涂'
];

export const INCOMING_TYPES = [
    '外购件', '原材料', '辅材', '外协件'
];

export const PLAN_STATUS_VALUES = ['Draft', 'Active', 'Completed'];

export const CLAIM_STATUS_VALUES = ['Open', 'Closed'];

// New: After Sales Feedback Sources
export const FEEDBACK_SOURCES = [
    '售后服务部', '销售部', '客户', '代理商'
];

// New: Granular After Sales Statuses
export const AS_STATUS_VALUES = [
    'New',           // 新建
    'In Progress',   // 处理中
    'Parts Pending', // 待发件
    'Verification',  // 待验证
    'Claiming',      // 索赔中
    'Closed'         // 已关闭
];

// New: Failure Types
export const FAILURE_TYPES = [
    'Electrical (电气)', 
    'Mechanical (机械)', 
    'Hydraulic (液压)', 
    'Structure (结构)', 
    'Software (软件)', 
    'Appearance (外观)', 
    'Performance (性能)',
    'Other (其他)'
];

// New: Failure Causes
export const FAILURE_CAUSES = [
    'Design (设计)', 
    'Manufacturing (制造)', 
    'Supplier (供应商)', 
    'Transport (运输)', 
    'Installation (安装)', 
    'Usage (使用)', 
    'Unknown (未知)'
];

// --- System Configuration for Logic ---
export const SystemConfig = {
    // Keywords to identify Purchasing/Outsourcing departments
    // Used to trigger "Supplier" field requirements
    purchasingKeywords: ['采购', '生产中心', 'Outsourcing', 'Purchasing', 'Supplier'],
};

// Helper to check if a department name implies purchasing/outsourcing
// Fixed: Added null-check for deptName
export const isPurchasingDepartment = (deptName?: string | null) => {
    if (!deptName) return false;
    return SystemConfig.purchasingKeywords.some(k => deptName.includes(k));
};
