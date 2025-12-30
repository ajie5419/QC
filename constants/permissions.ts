
import { Permission } from '../types';

export const PERMISSIONS = {
    ENGINEERING: 'edit_engineering' as Permission,
    AFTERSALES: 'edit_aftersales' as Permission,
    INSPECTION: 'edit_inspection' as Permission,
    PLANNING: 'edit_planning' as Permission,
    MASTER_DATA: 'manage_master_data' as Permission,
    DELETE: 'delete_records' as Permission,
    EXPORT: 'export_data' as Permission,
};

export const PERMISSION_LABELS: Record<Permission, string> = {
    'edit_engineering': 'Engineering Management (工程管理)',
    'edit_aftersales': 'After Sales Management (售后管理)',
    'edit_inspection': 'Inspection Management (检验管理)',
    'edit_planning': 'Quality Planning (质量策划)',
    'manage_master_data': 'Master Data Control (基础数据)',
    'delete_records': 'Delete Records (删除权限)',
    'export_data': 'Export Data (导出权限)'
};
