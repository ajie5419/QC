
import { 
  User, QualityRecord, AfterSalesRecord, InspectionRecord, DFMEARecord, 
  Order, Department, Supplier, QualityPlan, AuditLog, PaginatedResult, 
  GlobalSearchResult, Order360Result, StandardDocument
} from '../types';
import { api } from './api';

// --- Constants & Config ---
const ENDPOINTS = {
    AUTH: '/auth',
    USERS: '/users',
    ORDERS: '/orders',
    DEPARTMENTS: '/departments',
    SUPPLIERS: '/suppliers',
    QUALITY_RECORDS: '/quality_records',
    AFTER_SALES: '/after_sales',
    INSPECTIONS: '/inspections',
    DFMEA: '/dfmea',
    QUALITY_PLANS: '/quality_plans',
    AUDIT_LOGS: '/audit_logs',
    SETTINGS_AI: '/settings/ai',
    BACKUP: '/system/backup',
    RESTORE: '/system/restore',
    BACKUP_CONFIG: '/system/backup-config',
    BACKUP_FILES: '/system/backups',
    SEQUENCES: '/sequences',
    SEARCH_GLOBAL: '/search/global',
    UPLOAD: '/upload',
    HEALTH: '/health',
    STANDARD_DOCUMENTS: '/standard_documents'
};

export const safeUUID = (prefix: string = ''): string => {
  return (prefix ? prefix + '-' : '') + Date.now().toString(36) + Math.random().toString(36).substring(2);
};

/**
 * 辅助函数：清理对象中的无效参数
 */
const cleanParams = (params: Record<string, unknown>): string => {
    const cleaned: Record<string, string> = {};
    Object.keys(params).forEach(key => {
        const val = params[key];
        if (val !== undefined && val !== null && val !== '' && val !== 'undefined' && val !== 'null') {
            cleaned[key] = String(val);
        }
    });
    return new URLSearchParams(cleaned).toString();
};

class DBService {
  // --- Helpers ---

  /**
   * Safe localStorage token extraction
   */
  private getAuthToken(): string {
      try {
          const userStr = localStorage.getItem('quality_user_session');
          if (!userStr) return '';
          
          const user = JSON.parse(userStr);
          // Type guard for token
          if (user && typeof user === 'object' && 'token' in user && typeof user.token === 'string') {
              return user.token;
          }
      } catch (e) {
          console.error("Failed to parse user session", e);
      }
      return '';
  }

  /**
   * Generic Paginated Search Wrapper
   */
  private async getPaginated<T>(endpoint: string, params: Record<string, unknown>) {
      return api.get<PaginatedResult<T>>(`${endpoint}/search?${cleanParams(params)}`);
  }

  /**
   * Raw Fetch Wrapper for Blob/FormData (Backup/Restore)
   * Ensures headers and errors are handled uniformly
   */
  private async handleRawFetch(url: string, options: RequestInit = {}): Promise<Response> {
      const token = this.getAuthToken();
      const headers = {
          'Authorization': `Bearer ${token}`,
          ...options.headers
      };

      try {
          const response = await fetch(url, { ...options, headers });
          if (!response.ok) {
              // Try to parse JSON error, fallback to status text
              let errorMessage = response.statusText;
              try {
                  const errorBody = await response.json();
                  errorMessage = errorBody.error || errorBody.message || errorMessage;
              } catch {}
              throw new Error(errorMessage || `Request failed with status ${response.status}`);
          }
          return response;
      } catch (e: any) {
          console.error(`Network or API Error on ${url}:`, e);
          throw new Error(e.message || "Network Error");
      }
  }

  // --- Core Methods ---

  async checkConnection() { return api.checkHealth(); }
  async getRegistrationDepartments() { return api.get<{name: string}[]>(`${ENDPOINTS.AUTH}/departments`); }
  
  async registerUser(user: User) { return api.post<any>(`${ENDPOINTS.AUTH}/register`, user); }
  async loginUser(u: string, p: string) { return api.post<User>(`${ENDPOINTS.AUTH}/login`, { username: u, password: p }); }
  
  async getUser(username: string) { 
      try { 
          const users = await api.get<User[]>(`${ENDPOINTS.USERS}?username=${username}`); 
          return users && users.length > 0 ? users[0] : null;
      } catch { return null; } 
  }
  async getAllUsers() { return api.get<User[]>(ENDPOINTS.USERS); }
  async updateUser(user: User) { return api.post(ENDPOINTS.USERS, user); }
  async deleteUser(username: string) { return api.delete(`${ENDPOINTS.USERS}/${username}`); }

  // Generic Serial helper
  async getNextSerial(tableName: string): Promise<number> {
      const res = await api.get<{next: number}>(`${ENDPOINTS.SEQUENCES}/next/${tableName}`);
      return res.next;
  }

  // Master Data
  async getAllOrders() { return api.get<Order[]>(ENDPOINTS.ORDERS); }
  async saveOrder(order: Order) { return api.post(ENDPOINTS.ORDERS, order); }
  async deleteOrder(id: string) { return api.delete(`${ENDPOINTS.ORDERS}/${id}`); }
  async getAllDepartments() { return api.get<Department[]>(ENDPOINTS.DEPARTMENTS); }
  async saveDepartment(d: Department) { return api.post(ENDPOINTS.DEPARTMENTS, d); }
  async deleteDepartment(id: string) { return api.delete(`${ENDPOINTS.DEPARTMENTS}/${id}`); }
  async getAllSuppliers() { return api.get<Supplier[]>(ENDPOINTS.SUPPLIERS); }
  async saveSupplier(s: Supplier) { return api.post(ENDPOINTS.SUPPLIERS, s); }
  async deleteSupplier(id: string) { return api.delete(`${ENDPOINTS.SUPPLIERS}/${id}`); }

  // Engineering
  async getRecordsByYear(year: number) { return api.get<QualityRecord[]>(`${ENDPOINTS.QUALITY_RECORDS}?year=${year}`); }
  async getAllRecords() { return api.get<QualityRecord[]>(ENDPOINTS.QUALITY_RECORDS); }
  async saveRecord(record: QualityRecord) { return api.post(ENDPOINTS.QUALITY_RECORDS, record); }
  async deleteRecord(id: string) { return api.delete(`${ENDPOINTS.QUALITY_RECORDS}/${id}`); }
  async getNextSerialNumber() { return this.getNextSerial('quality_records'); }
  async getNextNCNumber(): Promise<string> {
      const res = await api.get<{nc: string}>(`${ENDPOINTS.SEQUENCES}/next-nc`);
      return res.nc;
  }

  // After-Sales
  async getAllAfterSalesRecords() { return api.get<AfterSalesRecord[]>(ENDPOINTS.AFTER_SALES); }
  async getAfterSalesByYear(year: number) { return api.get<AfterSalesRecord[]>(`${ENDPOINTS.AFTER_SALES}?year=${year}`); }
  // THIS IS THE METHOD THAT WAS MISSING OR NOT APPLIED CORRECTLY
  async getAfterSalesRecord(id: string) { return api.get<AfterSalesRecord>(`${ENDPOINTS.AFTER_SALES}/${id}`); }
  async saveAfterSalesRecord(r: AfterSalesRecord) { return api.post(ENDPOINTS.AFTER_SALES, r); }
  async deleteAfterSalesRecord(id: string) { return api.delete(`${ENDPOINTS.AFTER_SALES}/${id}`); }

  // Inspection
  async getInspectionsByYear(year: number) { return api.get<InspectionRecord[]>(`${ENDPOINTS.INSPECTIONS}?year=${year}`); }
  async getAllInspectionRecords() { return api.get<InspectionRecord[]>(ENDPOINTS.INSPECTIONS); }
  async saveInspectionRecord(r: InspectionRecord) { return api.post(ENDPOINTS.INSPECTIONS, r); }
  async deleteInspectionRecord(id: string) { return api.delete(`${ENDPOINTS.INSPECTIONS}/${id}`); }

  // Planning
  async getAllDFMEARecords() { return api.get<DFMEARecord[]>(ENDPOINTS.DFMEA); }
  async saveDFMEARecord(r: DFMEARecord) { return api.post(ENDPOINTS.DFMEA, r); }
  async deleteDFMEARecord(id: string) { return api.delete(`${ENDPOINTS.DFMEA}/${id}`); }
  async getAllQualityPlans() { return api.get<QualityPlan[]>(ENDPOINTS.QUALITY_PLANS); }
  async saveQualityPlan(p: QualityPlan) { return api.post(ENDPOINTS.QUALITY_PLANS, p); }
  async deleteQualityPlan(id: string) { return api.delete(`${ENDPOINTS.QUALITY_PLANS}/${id}`); }

  // Knowledge Base - Standards
  async getAllStandardDocuments() { return api.get<StandardDocument[]>(ENDPOINTS.STANDARD_DOCUMENTS); }
  async saveStandardDocument(d: StandardDocument) { return api.post(ENDPOINTS.STANDARD_DOCUMENTS, d); }
  async deleteStandardDocument(id: string) { return api.delete(`${ENDPOINTS.STANDARD_DOCUMENTS}/${id}`); }

  // Logs & Files
  async getLogs() { return api.get<AuditLog[]>(ENDPOINTS.AUDIT_LOGS); }
  
  async addLog(l: Omit<AuditLog, 'id' | 'timestamp'>) { 
      return api.post(ENDPOINTS.AUDIT_LOGS, { ...l, id: safeUUID(), timestamp: Date.now() }); 
  }
  
  async uploadFile(file: File) { return api.upload(file); }

  // System Settings (AI & Backup)
  async saveAISettings(settings: { provider: string, geminiKey?: string, deepseekKey?: string }) { 
      return api.post(ENDPOINTS.SETTINGS_AI, settings); 
  }
  async getAISettings() { 
      return api.get<{provider: string, geminiConfigured: boolean, deepseekConfigured: boolean}>(ENDPOINTS.SETTINGS_AI); 
  }

  // --- Backup & Restore (Raw Fetch Wrappers) ---

  async backupDatabase() {
      // Manual download requires raw blob handling
      const response = await this.handleRawFetch(`/api${ENDPOINTS.BACKUP}`);
      return await response.blob();
  }

  async restoreDatabase(file: File) {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await this.handleRawFetch(`/api${ENDPOINTS.RESTORE}`, { 
          method: 'POST', 
          body: formData 
      });
      return await response.json();
  }

  // Automated Backup API
  async getBackupConfig() {
      return api.get<{ enabled: boolean, time: string, retentionDays: number }>(ENDPOINTS.BACKUP_CONFIG);
  }

  async saveBackupConfig(config: { enabled: boolean, time: string, retentionDays: number }) {
      return api.post(ENDPOINTS.BACKUP_CONFIG, config);
  }

  async getServerBackups() {
      return api.get<{ name: string, size: number, date: string }[]>(ENDPOINTS.BACKUP_FILES);
  }

  async deleteServerBackup(filename: string) {
      return api.delete(`${ENDPOINTS.BACKUP_FILES}/${filename}`);
  }

  async downloadServerBackup(filename: string) {
      const response = await this.handleRawFetch(`/api${ENDPOINTS.BACKUP_FILES}/${filename}`);
      return await response.blob();
  }

  // Paginated Search (Centralized)
  async getPaginatedRecords(params: any) { 
      return this.getPaginated<QualityRecord>(ENDPOINTS.QUALITY_RECORDS, params); 
  }
  async getPaginatedAfterSales(params: any) { 
      return this.getPaginated<AfterSalesRecord>(ENDPOINTS.AFTER_SALES, params); 
  }
  async getPaginatedInspections(params: any) { 
      return this.getPaginated<InspectionRecord>(ENDPOINTS.INSPECTIONS, params); 
  }
  async getPaginatedDFMEA(params: any) { 
      return this.getPaginated<DFMEARecord>(ENDPOINTS.DFMEA, params); 
  }

  async globalSearch(query: string, keywords?: string[]): Promise<GlobalSearchResult[]> {
      const params = new URLSearchParams({ q: query });
      if (keywords && keywords.length > 0) {
          params.append('keywords', JSON.stringify(keywords));
      }
      return api.get<GlobalSearchResult[]>(`${ENDPOINTS.SEARCH_GLOBAL}?${params.toString()}`);
  }

  async getOrder360(orderNo: string): Promise<Order360Result> {
      return api.get<Order360Result>(`${ENDPOINTS.SEARCH_GLOBAL}?q=${encodeURIComponent(orderNo)}&type=order_aggregate`);
  }
}

export const dbService = new DBService();
