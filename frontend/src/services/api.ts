import axios from 'axios';
import type {
  DocumentItem,
  DocumentUploadResponse,
  DocumentStatusResponse,
  DocumentType,
  OcrResult,
  AuditLog
} from '../types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8085/api';
export const SWAGGER_URL =
  import.meta.env.VITE_SWAGGER_URL ||
  (API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE) + '/swagger-ui.html';

export const apiClient = axios.create({
  baseURL: API_BASE,
  headers: {
    'X-Client-Source': 'FRONTEND'
  }
});

export const api = {
  // Upload document with documentType and progress callback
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

  // List all uploaded documents with optional search & filters
  async listDocuments(query?: string, documentType?: string, status?: string): Promise<DocumentItem[]> {
    const response = await apiClient.get<DocumentItem[]>('/documents', {
      params: { query, documentType, status }
    });
    return response.data;
  },

  // Update and save user corrected standardized fields
  async updateExtractedFields(id: number, fields: any): Promise<OcrResult> {
    const response = await apiClient.put<OcrResult>(`/documents/${id}/fields`, fields);
    return response.data;
  },

  // Get single document details
  async getDocument(id: number): Promise<DocumentItem> {
    const response = await apiClient.get<DocumentItem>(`/documents/${id}`);
    return response.data;
  },

  // Poll processing status
  async getStatus(id: number): Promise<DocumentStatusResponse> {
    const response = await apiClient.get<DocumentStatusResponse>(`/documents/${id}/status`);
    return response.data;
  },

  // Get full structured OCR result
  async getOcrResult(id: number): Promise<OcrResult> {
    const response = await apiClient.get<OcrResult>(`/documents/${id}/result`);
    return response.data;
  },

  // Get plain extracted text
  async getExtractedText(id: number): Promise<string> {
    const response = await apiClient.get<string>(`/documents/${id}/text`, {
      responseType: 'text'
    });
    return response.data;
  },

  // Trigger reprocessing
  async retryProcessing(id: number): Promise<void> {
    await apiClient.post(`/documents/${id}/retry`);
  },

  // Delete document
  async deleteDocument(id: number): Promise<void> {
    await apiClient.delete(`/documents/${id}`);
  },

  // Download result file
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

  // Audit logs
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
  // PDF Utility Platform API (iLovePDF Style Operations)
  // ============================================================================

  async submitPdfToolJob(
    endpoint: string,
    files: File[],
    params?: Record<string, any>,
    onUploadProgress?: (progress: number) => void
  ): Promise<import('../types').PdfJobResponse> {
    const rootUrl = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE;
    const targetUrl = `${rootUrl}/api/v1${endpoint.startsWith('/') ? endpoint : '/' + endpoint}`;

    const formData = new FormData();
    if (files.length === 1 && !endpoint.includes('merge') && !endpoint.includes('images-to-pdf')) {
      formData.append('file', files[0]);
    } else {
      files.forEach((f) => formData.append('files', f));
    }

    // Append query parameters or form fields
    const queryParams: Record<string, any> = {};
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          queryParams[k] = v;
        }
      });
    }

    const response = await axios.post<import('../types').PdfJobResponse>(targetUrl, formData, {
      params: queryParams,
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

  async getPdfJobStatus(jobId: string): Promise<import('../types').PdfJobResponse> {
    const rootUrl = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE;
    const response = await axios.get<import('../types').PdfJobResponse>(`${rootUrl}/api/v1/jobs/${jobId}`, {
      headers: { 'X-Client-Source': 'FRONTEND' }
    });
    return response.data;
  },

  async downloadPdfJobOutput(jobId: string, outputFileName?: string): Promise<void> {
    const rootUrl = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE;
    const response = await axios.get(`${rootUrl}/api/v1/jobs/${jobId}/download`, {
      responseType: 'blob',
      headers: { 'X-Client-Source': 'FRONTEND' }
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

  async getPdfJobHistory(limit: number = 20): Promise<import('../types').PdfJobResponse[]> {
    const rootUrl = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE;
    const response = await axios.get<import('../types').PdfJobResponse[]>(`${rootUrl}/api/v1/history`, {
      params: { limit },
      headers: { 'X-Client-Source': 'FRONTEND' }
    });
    return response.data;
  }
};
