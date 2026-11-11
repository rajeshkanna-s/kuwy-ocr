import React, { useState, useRef } from 'react';
import type { DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { DOCUMENT_TYPE_LABELS } from '../types';
import type { DocumentType } from '../types';

interface UploadItem {
  id: string;
  file: File;
  documentType: DocumentType;
  progress: number;
  status: 'uploading' | 'queued' | 'completed' | 'error';
  documentId?: number;
  errorMessage?: string;
}

const DOC_TYPES: { type: DocumentType; label: string; icon: string; color: string }[] = [
  { type: 'AADHAR_CARD', label: 'Aadhar Card', icon: 'bi-person-badge', color: '#2563eb' },
  { type: 'PAN_CARD', label: 'PAN Card', icon: 'bi-credit-card-2-front', color: '#4f46e5' },
  { type: 'RC_COPY', label: 'RC Copy', icon: 'bi-car-front', color: '#7c3aed' },
  { type: 'VOTER_ID', label: 'Voter ID', icon: 'bi-person-vcard', color: '#0891b2' },
  { type: 'PASSPORT', label: 'Passport', icon: 'bi-passport', color: '#059669' },
  { type: 'LICENCE_COPY', label: 'Licence Copy', icon: 'bi-card-heading', color: '#d97706' },
  { type: 'INVOICE_BILL', label: 'Invoice Bill', icon: 'bi-receipt', color: '#e11d48' },
  { type: 'DO_COPY', label: 'DO Copy', icon: 'bi-truck', color: '#0d9488' },
  { type: 'OTHERS', label: 'Others', icon: 'bi-file-earmark-text', color: '#475569' },
];

export const UploadPage: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedType, setSelectedType] = useState<DocumentType>('AADHAR_CARD');
  const [language, setLanguage] = useState('eng');
  const [uploadingAll, setUploadingAll] = useState(false);

  const allowedExtensions = ['jpg', 'jpeg', 'png', 'pdf', 'txt', 'doc', 'docx'];

  const validateFile = (file: File): string | null => {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !allowedExtensions.includes(ext)) {
      return `Unsupported format (.${ext})`;
    }
    if (file.size > 50 * 1024 * 1024) {
      return 'Exceeds 50MB limit';
    }
    return null;
  };

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const newItems: UploadItem[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const error = validateFile(file);
      newItems.push({
        id: `${file.name}-${Date.now()}-${i}`,
        file,
        documentType: selectedType,
        progress: 0,
        status: error ? 'error' : 'queued',
        errorMessage: error || undefined,
      });
    }
    setUploads((prev) => [...prev, ...newItems]);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const startUpload = async () => {
    setUploadingAll(true);

    for (const item of uploads) {
      if (item.status === 'completed' || item.errorMessage) continue;

      setUploads((prev) =>
        prev.map((u) => (u.id === item.id ? { ...u, status: 'uploading', progress: 20 } : u))
      );

      try {
        const res = await api.uploadDocument(item.file, item.documentType, language, (progress) => {
          setUploads((prev) =>
            prev.map((u) => (u.id === item.id ? { ...u, progress } : u))
          );
        });

        setUploads((prev) =>
          prev.map((u) =>
            u.id === item.id
              ? { ...u, status: 'completed', progress: 100, documentId: res.id }
              : u
          )
        );
      } catch (err: any) {
        setUploads((prev) =>
          prev.map((u) =>
            u.id === item.id
              ? {
                  ...u,
                  status: 'error',
                  progress: 0,
                  errorMessage: err.response?.data?.message || err.message || 'Upload failed',
                }
              : u
          )
        );
      }
    }

    setUploadingAll(false);
  };

  const removeItem = (id: string) => {
    setUploads((prev) => prev.filter((u) => u.id !== id));
  };

  const updateItemDocType = (id: string, type: DocumentType) => {
    setUploads((prev) => prev.map((u) => (u.id === id ? { ...u, documentType: type } : u)));
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const getExtBadge = (filename: string) => {
    const ext = filename.split('.').pop()?.toUpperCase() || 'FILE';
    const colors: Record<string, string> = {
      PDF: '#dc2626',
      JPG: '#2563eb',
      JPEG: '#2563eb',
      PNG: '#0284c7',
      DOC: '#4f46e5',
      DOCX: '#4f46e5',
      TXT: '#059669',
    };
    const bg = colors[ext] || '#475569';
    return (
      <span
        style={{
          background: `${bg}15`,
          color: bg,
          border: `1px solid ${bg}30`,
          fontSize: '0.7rem',
          fontWeight: 700,
          padding: '2px 7px',
          borderRadius: '4px',
        }}
      >
        {ext}
      </span>
    );
  };

  return (
    <div className="container py-4" style={{ maxWidth: '980px' }}>
      {/* Slim Header Bar */}
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h4 className="fw-bold mb-0 text-slate-900">Document OCR Upload</h4>
        </div>
        <div className="d-flex align-items-center gap-2">
          <span className="small text-muted fw-semibold">Language:</span>
          <select
            className="form-select form-select-sm"
            style={{ width: '130px', borderRadius: '6px', fontSize: '0.82rem' }}
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="eng">English (eng)</option>
            <option value="hin">Hindi (hin)</option>
            <option value="tam">Tamil (tam)</option>
          </select>
          <button
            className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1"
            onClick={() => navigate('/documents')}
          >
            <i className="bi bi-table"></i> Repository
          </button>
        </div>
      </div>

      {/* Main Slim Card */}
      <div className="card-enterprise p-3 mb-3">
        {/* Document Type Selector - Slim Pills */}
        <div className="mb-3">
          <div className="small fw-bold text-uppercase text-muted mb-2" style={{ fontSize: '0.72rem', letterSpacing: '0.05em' }}>
            Document Type
          </div>
          <div className="d-flex flex-wrap gap-1.5">
            {DOC_TYPES.map((dt) => {
              const active = selectedType === dt.type;
              return (
                <button
                  key={dt.type}
                  type="button"
                  onClick={() => setSelectedType(dt.type)}
                  className="btn btn-sm d-flex align-items-center gap-1.5"
                  style={{
                    borderRadius: '7px',
                    padding: '6px 12px',
                    fontSize: '0.82rem',
                    fontWeight: active ? 600 : 500,
                    background: active ? dt.color : '#f8fafc',
                    color: active ? '#ffffff' : '#334155',
                    border: active ? `1px solid ${dt.color}` : '1px solid #e2e8f0',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <i className={`bi ${dt.icon}`} style={{ color: active ? '#ffffff' : dt.color }}></i>
                  <span>{dt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Slim Dropzone */}
        <div
          className={`dropzone-enterprise py-4 px-3 ${isDragging ? 'dragging' : ''}`}
          style={{ borderRadius: '12px' }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            type="file"
            ref={fileInputRef}
            style={{ display: 'none' }}
            multiple
            accept=".jpg,.jpeg,.png,.pdf,.txt,.doc,.docx"
            onChange={(e) => handleFiles(e.target.files)}
          />

          <div className="d-flex flex-column align-items-center justify-content-center">
            <div
              className="mb-2 d-flex align-items-center justify-content-center"
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                background: '#eff6ff',
                color: '#2563eb',
                fontSize: '1.4rem',
              }}
            >
              <i className="bi bi-cloud-arrow-up-fill"></i>
            </div>
            <div className="fw-bold text-slate-900 mb-1" style={{ fontSize: '0.95rem' }}>
              Drag & drop files here, or <span className="text-primary text-decoration-underline">browse</span>
            </div>
            <div className="d-flex gap-1.5 flex-wrap justify-content-center mt-1">
              {['JPG', 'PNG', 'PDF', 'DOCX', 'TXT'].map((f) => (
                <span
                  key={f}
                  className="badge bg-white text-secondary border"
                  style={{ fontSize: '0.68rem', fontWeight: 600, padding: '3px 7px' }}
                >
                  {f}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Compact Upload Queue Table */}
      {uploads.length > 0 && (
        <div className="card-enterprise overflow-hidden">
          <div className="px-3 py-2.5 bg-light border-bottom d-flex justify-content-between align-items-center">
            <span className="fw-bold small text-slate-800">
              Upload Queue ({uploads.length})
            </span>
            <div className="d-flex gap-2">
              <button
                className="btn btn-sm btn-outline-secondary py-1 px-2"
                style={{ fontSize: '0.78rem' }}
                onClick={() => setUploads([])}
                disabled={uploadingAll}
              >
                Clear
              </button>
              <button
                className="btn btn-sm btn-primary py-1 px-3 fw-semibold d-flex align-items-center gap-1.5"
                style={{ fontSize: '0.8rem' }}
                onClick={startUpload}
                disabled={uploadingAll || uploads.every((u) => u.status === 'completed')}
              >
                {uploadingAll ? (
                  <>
                    <span className="spinner-border spinner-border-sm"></span>
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <i className="bi bi-play-fill"></i>
                    <span>Extract All</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="table-responsive">
            <table className="table table-sm align-middle mb-0" style={{ fontSize: '0.85rem' }}>
              <thead className="table-light text-muted" style={{ fontSize: '0.74rem', textTransform: 'uppercase' }}>
                <tr>
                  <th className="ps-3 py-2">File</th>
                  <th className="py-2">Format</th>
                  <th className="py-2">Size</th>
                  <th className="py-2">Document Type</th>
                  <th className="py-2">Status</th>
                  <th className="pe-3 py-2 text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {uploads.map((item) => (
                  <tr key={item.id}>
                    <td className="ps-3 py-2 fw-semibold text-truncate" style={{ maxWidth: '240px' }} title={item.file.name}>
                      {item.file.name}
                    </td>
                    <td className="py-2">{getExtBadge(item.file.name)}</td>
                    <td className="py-2 text-muted font-monospace" style={{ fontSize: '0.78rem' }}>
                      {formatSize(item.file.size)}
                    </td>
                    <td className="py-2">
                      <select
                        className="form-select form-select-sm py-0.5"
                        style={{ width: '140px', fontSize: '0.78rem' }}
                        value={item.documentType}
                        disabled={item.status === 'completed' || item.status === 'uploading'}
                        onChange={(e) => updateItemDocType(item.id, e.target.value as DocumentType)}
                      >
                        {Object.entries(DOCUMENT_TYPE_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2" style={{ minWidth: '130px' }}>
                      {item.status === 'uploading' ? (
                        <div className="progress" style={{ height: '6px' }}>
                          <div
                            className="progress-bar progress-bar-striped progress-bar-animated"
                            style={{ width: `${item.progress}%` }}
                          ></div>
                        </div>
                      ) : item.status === 'completed' ? (
                        <span className="badge bg-success-subtle text-success border border-success-subtle">
                          <i className="bi bi-check-circle-fill me-1"></i> Extracted
                        </span>
                      ) : item.status === 'error' ? (
                        <span className="badge bg-danger-subtle text-danger border border-danger-subtle" title={item.errorMessage}>
                          {item.errorMessage || 'Error'}
                        </span>
                      ) : (
                        <span className="badge bg-secondary-subtle text-secondary">Queued</span>
                      )}
                    </td>
                    <td className="pe-3 py-2 text-end">
                      {item.status === 'completed' && item.documentId ? (
                        <button
                          className="btn btn-sm btn-primary py-0.5 px-2"
                          style={{ fontSize: '0.76rem' }}
                          onClick={() => navigate(`/documents/${item.documentId}`)}
                        >
                          Open Result <i className="bi bi-arrow-right ms-1"></i>
                        </button>
                      ) : (
                        <button
                          className="btn btn-sm text-secondary border-0 p-1"
                          onClick={() => removeItem(item.id)}
                          disabled={item.status === 'uploading'}
                        >
                          <i className="bi bi-x-lg"></i>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
