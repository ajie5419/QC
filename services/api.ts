
const API_URL = '/api';
const DEFAULT_TIMEOUT = 15000;
const MAX_RETRIES = 2;

const ERROR_MAP: Record<string, string> = {
    'USER_NOT_FOUND': '用户不存在',
    'INCORRECT_PASSWORD': '密码错误',
    'USER_EXISTS': '用户已存在',
    'MISSING_TOKEN': '未登录或Token丢失',
    'INVALID_TOKEN': '登录已过期，请重新登录',
    'ACCESS_DENIED': '权限不足',
    'TABLE_NOT_ALLOWED': '非法的数据表访问',
    'CONCURRENCY_CONFLICT': '数据已被他人修改，请刷新后重试',
    'NO_FILE_UPLOADED': '请选择要上传的文件',
    'INVALID_FILE_TYPE': '不支持的文件类型',
    'RATE_LIMIT_EXCEEDED': '请求过于频繁，请稍后再试',
    'USER_REVOKED': '用户账号已失效'
};

export class ApiClient {
  
  private getAuthHeaders(): HeadersInit {
      try {
          const userStr = localStorage.getItem('quality_user_session');
          if (!userStr) return {};
          
          const user = JSON.parse(userStr);
          if (user && typeof user.token === 'string' && user.token.trim() !== '') {
              return { 'Authorization': `Bearer ${user.token}` };
          }
          return {};
      } catch (e) {
          console.error("Auth Header Parse Error", e);
          return {};
      }
  }

  private async fetchWithRetry(url: string, options: RequestInit = {}, retries = MAX_RETRIES): Promise<Response> {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT);
    
    const authHeaders = this.getAuthHeaders();
    const headers = {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...options.headers
    };

    try {
        const response = await fetch(url, {
            ...options,
            signal: controller.signal,
            headers
        });
        clearTimeout(id);

        if ([502, 503, 504].includes(response.status) && retries > 0) {
            await new Promise(r => setTimeout(r, 1000 * (MAX_RETRIES - retries + 1)));
            return this.fetchWithRetry(url, options, retries - 1);
        }

        return response;
    } catch (e: any) {
        clearTimeout(id);
        if (e.name === 'AbortError' && retries > 0) {
            return this.fetchWithRetry(url, options, retries - 1);
        }
        throw e;
    }
  }

  private async parseResponse(res: Response, endpoint: string) {
      if (res.status === 401) {
          try {
              const errBody = await res.json();
              console.warn(`401 on ${endpoint}:`, errBody);
          } catch(e) {}
          this.handleUnauthorized(endpoint);
      }
      if (res.status === 409) throw new Error("CONCURRENCY_CONFLICT");
      
      let data;
      try {
          data = await res.json();
      } catch (e) {
          if (!res.ok) throw new Error(res.statusText || 'API Error');
          return null;
      }

      if (!res.ok) {
          let errMsg = data.error || data.message || res.statusText;
          
          // Translate known errors
          if (ERROR_MAP[errMsg]) {
              errMsg = ERROR_MAP[errMsg];
          } else if (errMsg.startsWith('VALIDATION_ERROR:')) {
              errMsg = errMsg.replace('VALIDATION_ERROR:', '数据校验失败:');
          }
          
          throw new Error(errMsg);
      }

      if (data && typeof data === 'object' && 'code' in data && 'data' in data) {
          if (data.code !== 200) throw new Error(data.msg || 'Unknown Error');
          return data.data;
      }

      return data;
  }

  public async get<T>(endpoint: string): Promise<T> {
      const url = endpoint.startsWith('http') ? endpoint : `${API_URL}${endpoint}`;
      const res = await this.fetchWithRetry(url, { method: 'GET' });
      return this.parseResponse(res, endpoint);
  }

  public async post<T>(endpoint: string, data: any): Promise<T> {
      const url = `${API_URL}${endpoint}`;
      const res = await this.fetchWithRetry(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
      });
      return this.parseResponse(res, endpoint);
  }

  public async delete(endpoint: string): Promise<void> {
      const url = `${API_URL}${endpoint}`;
      const res = await this.fetchWithRetry(url, { method: 'DELETE' });
      await this.parseResponse(res, endpoint);
  }

  public async upload(file: File): Promise<string> {
      const url = `${API_URL}/upload`;
      const formData = new FormData();
      formData.append('file', file);
      
      const authHeaders = this.getAuthHeaders();
      const res = await fetch(url, { 
          method: 'POST', 
          headers: { ...authHeaders }, 
          body: formData 
      });
      
      const data = await this.parseResponse(res, url);
      return data.url;
  }

  public async checkHealth(): Promise<boolean> {
      try {
          const res = await fetch(`${API_URL}/health`, { cache: 'no-store' });
          const json = await res.json();
          return res.ok && (json.status === 'ok' || (json.data && json.data.status === 'ok'));
      } catch (e) { return false; }
  }

  private handleUnauthorized(endpoint: string) {
      if (!endpoint.includes('/auth/') && localStorage.getItem('quality_user_session')) {
          localStorage.removeItem('quality_user_session');
          window.dispatchEvent(new Event('auth:logout'));
      }
      throw new Error("UNAUTHORIZED");
  }
}

export const api = new ApiClient();
