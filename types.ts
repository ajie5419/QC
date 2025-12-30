import React from 'react';

// --- Roles & Permissions ---
export type UserRole = 'Admin' | 'User';

export type Permission = 
  | 'edit_engineering' 
  | 'edit_aftersales' 
  | 'edit_inspection' 
  | 'edit_planning' 
  | 'manage_master_data' 
  | 'delete_records' 
  | 'export_data';

export interface User {
  username: string;
  password?: string;
  role: UserRole;
  department?: string;
  permissions?: Permission[];
  createdAt?: number;
  token?: string;
}

// --- Master Data ---
export interface Order {
  orderNumber: string;
  customerName: string;
  productName: string;
  quantity: number;
  deliveryDate: string;
}

export interface Department {
  id: string;
  name: string;
  bu: string;
}

export interface Supplier {
  id: string;
  name: string;
}

// --- Engineering (Quality Records) ---
export interface QualityRecord {
  id: string;
  serialNumber?: number;
  date: string;
  status: 'Open' | 'Closed';
  orderNumber: string;
  partName: string;
  description: string;
  quantity: number;
  lossPersonnelCount?: number;
  lossHours?: number;
  lossAmount?: number;
  responsibleDepartment?: string;
  responsibleBU?: string;
  inspector: string;
  analysis?: string;
  solution?: string;
  issuePhoto?: string;
  rectificationPhoto?: string;
  isClaim?: boolean;
  nonConformanceNumber?: string;
  lastEditor?: string;
  sourceAfterSalesId?: string;
  createdAt: number;
}

// --- After Sales ---
export interface AfterSalesRecord {
  id: string;
  serialNumber?: number;
  occurDate?: string;
  claimStatus?: string;
  orderNumber: string;
  projectName?: string;
  productType?: string;
  shipDate?: string;
  warrantyStatus?: string;
  issueDescription: string;
  quantity?: number;
  feedbackDept?: string;
  solution?: string;
  actualSolution?: string;
  qualityLoss?: number;
  actualClaim?: number;
  respDept?: string;
  supplierBrand?: string;
  photos?: string[];
  isClaim?: boolean;
  remarks?: string;
  failureType?: string;
  failureCause?: string;
  linkedEngineeringId?: string;
  createdAt: number;
}

// --- Inspection ---
export type ProcessCategory = 'Manufacturing' | 'Incoming' | 'Shipping';
export type InspectionResult = 'Pass' | 'Fail' | 'Conditional';

export interface InspectionRecord {
  id: string;
  serialNumber?: number;
  date: string;
  category: ProcessCategory;
  orderNumber: string;
  result: InspectionResult;
  docStatus?: string;
  inspector: string;
  quantity?: number;
  remarks?: string;
  createdAt: number;
  
  // Manufacturing specific
  processName?: string;
  firstLevelPartName?: string;
  partName?: string;
  team?: string;
  qualityRecordFilled?: boolean;

  // Incoming specific
  incomingType?: string;
  supplierName?: string;
  itemName?: string;

  // Shipping specific
  projectName?: string;
  shippingDocs?: string;
  packingList?: string;
  packingListPhotos?: string[];
  
  reporter?: string;
}

// --- DFMEA ---
export interface DFMEARecord {
  id: string;
  serialNumber?: number;
  project?: string;
  orderNumber?: string;
  item?: string;
  failureMode?: string;
  effect?: string;
  severity: number;
  cause?: string;
  occurrence: number;
  detection: number;
  rpn: number;
  preventionControl?: string;
  detectionControl?: string;
  recommendedAction?: string;
  status: 'Open' | 'Closed' | 'Archived';
  responsibility?: string;
  targetDate?: string;
  createdAt: number;
}

// --- Quality Planning ---
export interface PlanDocument {
  id: string;
  name: string;
  type: 'Drawing' | 'Agreement' | 'Spec';
  uploadDate: string;
  status: 'Pending' | 'Approved' | 'Rejected';
}

export interface ITPItem {
  id: string;
  item: string;
  category: string;
  ratio: string;
  method: string;
  timing: string;
  acceptanceCriteria: string;
  outputDoc: string;
  pointTolian: string;
  pointQA: string;
  pointClient: string;
  owner: string;
  status: 'Pending' | 'Completed';
  scope?: string;
}

export interface QualityPlan {
  id: string;
  orderNumber: string;
  projectName?: string;
  customer?: string;
  documents: PlanDocument[];
  itpItems: ITPItem[];
  planStatus: 'Draft' | 'Active' | 'Completed' | 'Archived';
  preparedBy: string;
  createdAt: number;
  updatedAt?: number;
}

// --- Knowledge Base ---
export interface StandardDocument {
  id: string;
  name: string;
  category: string;
  path: string;
  size: number;
  uploadedBy: string;
  createdAt: number;
}

// --- System ---
export interface AuditLog {
  id: string;
  user: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  timestamp: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface GlobalSearchResult {
  id: string;
  _sourceType: 'Engineering' | 'AfterSales' | 'Inspection' | 'DFMEA';
  _score: number;
  [key: string]: any;
}

export interface Order360Result {
  order: Order;
  engineering: QualityRecord[];
  afterSales: AfterSalesRecord[];
  inspection: InspectionRecord[];
  dfmea: DFMEARecord[];
  plans: QualityPlan[];
}

// --- Utility Functions ---
export const hasPermission = (user: User | null, permission: Permission): boolean => {
    if (!user) return false;
    if (user.role === 'Admin') return true;
    return user.permissions?.includes(permission) || false;
};

export const isLockedByYear = (dateInput: string | number | undefined, user: User | null): boolean => {
    if (!dateInput) return false;
    if (user?.role === 'Admin') return false;
    
    let year: number;
    if (typeof dateInput === 'number') {
        year = new Date(dateInput).getFullYear();
    } else {
        year = parseInt(dateInput.toString().substring(0, 4));
    }
    
    const currentYear = new Date().getFullYear();
    return year < currentYear;
};