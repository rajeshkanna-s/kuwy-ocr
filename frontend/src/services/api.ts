import axios from 'axios';
import type {
  DocumentItem,
  DocumentUploadResponse,
  DocumentStatusResponse,
  DocumentType,
  OcrResult,
  AuditLog,
  AuthResponse,
  SignUpRequest,
  LoginRequest,
  UserProfile,
  PdfJobResponse
} from '../types';

export const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8085/api';
export const SWAGGER_URL =
  import.meta.env.VITE_SWAGGER_URL ||
  (API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE) + '/swagger-ui.html';

export const getStoredToken = (): string | null => {
  return localStorage.getItem('kuwy_auth_token');
};

export const setStoredToken = (token: string, user?: UserProfile) => {
  localStorage.setItem('kuwy_auth_token', token);
  if (user) {
    localStorage.setItem('kuwy_auth_user', JSON.stringify(user));
  }
};

export const clearStoredToken = () => {
  localStorage.removeItem('kuwy_auth_token');
  localStorage.removeItem('kuwy_auth_user');
};

export const getStoredUser = (): UserProfile | null => {
  const token = getStoredToken();
  if (!token) {
    // If no token exists, the user is not authenticated; clear any stale user data
    localStorage.removeItem('kuwy_auth_user');
    return null;
  }
  const u = localStorage.getItem('kuwy_auth_user');
  if (u) {
    try {
      return JSON.parse(u) as UserProfile;
    } catch {
      return null;
    }
  }
  return null;
};

export const isAdminUser = (user?: UserProfile | null): boolean => {
  const u = user !== undefined ? user : getStoredUser();
  return u?.role === 'ROLE_ADMIN';
};

export const apiClient = axios.create({
  baseURL: API_BASE,
  headers: {
    'X-Client-Source': 'FRONTEND'
  }
});

// Axios Request Interceptor: Automatically injects JWT Bearer token into every request
apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response Interceptor: Catch 401 Unauthorized across both axios and apiClient
const handle401Unauthorized = (error: any) => {
  if (error.response && error.response.status === 401) {
    clearStoredToken();
    window.dispatchEvent(new CustomEvent('kuwy-auth-unauthorized'));
    if (
      !window.location.pathname.startsWith('/login') &&
      !window.location.pathname.startsWith('/signup') &&
      !window.location.pathname.startsWith('/api-docs')
    ) {
      window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
    }
  }
  return Promise.reject(error);
};

axios.interceptors.response.use((res) => res, handle401Unauthorized);
apiClient.interceptors.response.use((res) => res, handle401Unauthorized);

const getAuthHeaders = (): Record<string, string> => {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'X-Client-Source': 'FRONTEND'
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

export const api = {
  // ============================================================================
  // Authentication & User APIs
  // ============================================================================

  async signup(data: SignUpRequest): Promise<AuthResponse> {
    const rootUrl = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE;
    const response = await axios.post<AuthResponse>(`${rootUrl}/api/v1/auth/signup`, data);
    setStoredToken(response.data.token, response.data.user);
    return response.data;
  },

  async login(data: LoginRequest): Promise<AuthResponse> {
    const rootUrl = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE;
    const response = await axios.post<AuthResponse>(`${rootUrl}/api/v1/auth/login`, data);
    setStoredToken(response.data.token, response.data.user);
    return response.data;
  },

  async getProfile(): Promise<UserProfile> {
    const rootUrl = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE;
    const response = await axios.get<UserProfile>(`${rootUrl}/api/v1/auth/me`, {
      headers: getAuthHeaders()
    });
    return response.data;
  },

  async logout(): Promise<void> {
    const token = getStoredToken();
    try {
      if (token) {
        const rootUrl = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE;
        await axios.post(`${rootUrl}/api/v1/auth/logout`, null, {
          headers: { Authorization: `Bearer ${token}` }
        });
      }
    } catch {
      // Clear local session cleanly even if server session already expired
    } finally {
      clearStoredToken();
    }
  },

  // ============================================================================
  // Document OCR & KYC Extraction APIs
  // ============================================================================

  async uploadDocument(
    file: File,
    documentType: DocumentType = 'OTHERS',
    language: string = 'eng',
    onUploadProgress?: (progress: number) => void
  ): Promise<DocumentUploadResponse> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('documentType', documentType);
    formData.append('language', language);

    const response = await apiClient.post<DocumentUploadResponse>('/documents', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        'X-Client-Source': 'FRONTEND'
      },
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total && onUploadProgress) {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onUploadProgress(percentCompleted);
        }
      }
    });
    return response.data;
  },

  async getDocument(id: number): Promise<DocumentItem> {
    const response = await apiClient.get<DocumentItem>(`/documents/${id}`);
    return response.data;
  },

  async getDocumentStatus(id: number): Promise<DocumentStatusResponse> {
    const response = await apiClient.get<DocumentStatusResponse>(`/documents/${id}/status`);
    return response.data;
  },

  async getDocumentResult(id: number): Promise<OcrResult> {
    const response = await apiClient.get<OcrResult>(`/documents/${id}/result`);
    return response.data;
  },

  async getOcrResult(id: number): Promise<OcrResult> {
    return this.getDocumentResult(id);
  },

  async updateExtractedFields(id: number, fields: any): Promise<OcrResult> {
    const response = await apiClient.put<OcrResult>(`/documents/${id}/fields`, fields);
    return response.data;
  },

  async listDocuments(params?: {
    query?: string;
    type?: string;
    status?: string;
  }): Promise<DocumentItem[]> {
    const response = await apiClient.get<DocumentItem[]>('/documents', { params });
    return response.data;
  },

  async getExtractedText(id: number): Promise<string> {
    const response = await apiClient.get<string>(`/documents/${id}/text`, {
      responseType: 'text'
    });
    return response.data;
  },

  async retryProcessing(id: number): Promise<void> {
    await apiClient.post(`/documents/${id}/retry`);
  },

  async deleteDocument(id: number): Promise<void> {
    await apiClient.delete(`/documents/${id}`);
  },

  async downloadResult(id: number, format: 'txt' | 'json', fileName: string): Promise<void> {
    const response = await apiClient.get(`/documents/${id}/result/download`, {
      params: { format },
      responseType: 'blob'
    });

    const blob = new Blob([response.data], {
      type: format === 'json' ? 'application/json' : 'text/plain;charset=utf-8'
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${fileName}_ocr.${format}`);
    document.body.appendChild(link);
    link.click();
    link.parentNode?.removeChild(link);
    window.URL.revokeObjectURL(url);
  },

  async getAuditLogs(limit: number = 50): Promise<AuditLog[]> {
    const response = await apiClient.get<AuditLog[]>('/audit', {
      params: { limit }
    });
    return response.data;
  },

  async getDocumentAuditLogs(documentId: number): Promise<AuditLog[]> {
    const response = await apiClient.get<AuditLog[]>(`/audit/document/${documentId}`);
    return response.data;
  },

  // ============================================================================
  // Kuwy Tools — PDF Processing APIs
  // ============================================================================

  async submitPdfToolJob(
    endpoint: string,
    files: File[],
    params?: Record<string, any>,
    onUploadProgress?: (progress: number) => void
  ): Promise<PdfJobResponse> {
    const rootUrl = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE;
    const targetUrl = `${rootUrl}/api/v1${endpoint.startsWith('/') ? endpoint : '/' + endpoint}`;

    const formData = new FormData();
    if (files.length === 1 && !endpoint.includes('merge') && !endpoint.includes('images-to-pdf')) {
      formData.append('file', files[0]);
    } else {
      files.forEach((f) => formData.append('files', f));
    }

    const queryParams: Record<string, any> = {};
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          queryParams[k] = v;
        }
      });
    }

    const response = await axios.post<PdfJobResponse>(targetUrl, formData, {
      params: queryParams,
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'multipart/form-data'
      },
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total && onUploadProgress) {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onUploadProgress(percentCompleted);
        }
      }
    });
    return response.data;
  },

  async getPdfJobStatus(jobId: string): Promise<PdfJobResponse> {
    const rootUrl = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE;
    const response = await axios.get<PdfJobResponse>(`${rootUrl}/api/v1/jobs/${jobId}`, {
      headers: getAuthHeaders()
    });
    return response.data;
  },

  async downloadPdfJobOutput(jobId: string, outputFileName?: string): Promise<void> {
    const rootUrl = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE;
    const response = await axios.get(`${rootUrl}/api/v1/jobs/${jobId}/download`, {
      responseType: 'blob',
      headers: getAuthHeaders()
    });

    const blob = new Blob([response.data]);
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', outputFileName || `processed_${jobId}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.parentNode?.removeChild(link);
    window.URL.revokeObjectURL(url);
  },

  async getPdfJobHistory(limit: number = 20): Promise<PdfJobResponse[]> {
    const rootUrl = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE;
    const response = await axios.get<PdfJobResponse[]>(`${rootUrl}/api/v1/history`, {
      params: { limit },
      headers: getAuthHeaders()
    });
    return response.data;
  }
};
