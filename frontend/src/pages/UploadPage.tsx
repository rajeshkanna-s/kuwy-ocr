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

const DOC_TYPES: {
  type: DocumentType;
  label: string;
  icon: string;
  color: string;
  hint: string;
  tag: string;
}[] = [
  { type: 'AADHAR_CARD', label: 'Aadhaar Card', icon: 'bi-person-badge', color: '#2563eb', hint: 'UIDAI 12-digit ID, DOB, Gender', tag: 'Identity' },
  { type: 'PAN_CARD', label: 'PAN Card', icon: 'bi-credit-card-2-front', color: '#4f46e5', hint: 'ITD 10-char Alphanumeric, Name', tag: 'Tax' },
  { type: 'RC_COPY', label: 'RC Copy', icon: 'bi-car-front', color: '#7c3aed', hint: 'Registration, Chassis & Engine No', tag: 'Vehicle' },
  { type: 'VOTER_ID', label: 'Voter ID', icon: 'bi-person-vcard', color: '#0891b2', hint: 'EPIC No, Elector details', tag: 'Identity' },
  { type: 'PASSPORT', label: 'Passport', icon: 'bi-passport', color: '#059669', hint: 'Passport No, Expiry & MRZ', tag: 'Travel' },
  { type: 'LICENCE_COPY', label: 'Licence Copy', icon: 'bi-card-heading', color: '#d97706', hint: 'Driving Licence No, Validity', tag: 'License' },
  { type: 'INVOICE_BILL', label: 'Invoice / Bill', icon: 'bi-receipt', color: '#e11d48', hint: 'Invoice No, Total Due, Vendor', tag: 'Finance' },
  { type: 'DO_COPY', label: 'DO Copy', icon: 'bi-truck', color: '#0d9488', hint: 'Delivery Order, Dealer & Vehicle', tag: 'Logistics' },
  { type: 'OTHERS', label: 'General / Others', icon: 'bi-file-earmark-text', color: '#475569', hint: 'General text & multi-page OCR', tag: 'Document' },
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
        prev.map((u) => (u.id === item.id ? { ...u, status: 'uploading', progress: 25 } : u))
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
          fontSize: '0.72rem',
          fontWeight: 700,
          padding: '2px 8px',
          borderRadius: '5px',
          fontFamily: 'var(--font-mono)',
        }}
      >
        .{ext}
      </span>
    );
  };

  const totalQueuedBytes = uploads.reduce((acc, u) => acc + u.file.size, 0);

  return (
    <div className="container py-4" style={{ maxWidth: '1080px' }}>
      {/* Executive Command-Bar Header */}
      <div className="page-header-bar mb-3">
        <div className="page-title-group">
          <div>
            <h4 className="page-title d-flex align-items-center gap-2">
              <i className="bi bi-cloud-arrow-up text-primary"></i>
              <span>Intelligent Document Upload</span>
            </h4>
            <div className="text-muted small mt-1">
              Select document classification, choose primary recognition language, and upload single or batch documents.
            </div>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2 flex-wrap">
          {/* Language Selector Pill */}
          <div className="d-flex align-items-center gap-1 bg-white border rounded-3 px-2 py-1 shadow-xs">
            <i className="bi bi-translate text-muted"></i>
            <span className="small text-muted fw-semibold me-1">Lang:</span>
            <select
              className="form-select form-select-sm border-0 bg-transparent fw-bold text-slate-800"
              style={{ width: '130px', fontSize: '0.82rem', padding: '2px 6px' }}
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="eng">English (eng)</option>
              <option value="tam">Tamil (தமிழ்)</option>
              <option value="hin">Hindi (हिन्दी)</option>
            </select>
          </div>

          <button
            className="btn btn-outline-secondary btn-toolbar-action bg-white shadow-xs"
            onClick={() => navigate('/documents')}
          >
            <i className="bi bi-folder2-open"></i>
            <span>Document Repository</span>
          </button>
        </div>
      </div>

      {/* Main Upload Card */}
      <div className="card-enterprise p-4 mb-4">
        {/* Step 1: Document Classification Cards */}
        <div className="mb-4">
          <div className="d-flex align-items-center justify-content-between mb-2">
            <span className="small fw-bold text-uppercase text-muted" style={{ fontSize: '0.74rem', letterSpacing: '0.05em' }}>
              <i className="bi bi-1-circle-fill text-primary me-1"></i> 1. Select Target Document Type
            </span>
            <span className="badge bg-light text-muted border font-monospace" style={{ fontSize: '0.72rem' }}>
              Active: {DOCUMENT_TYPE_LABELS[selectedType]}
            </span>
          </div>

          <div className="doc-card-grid">
            {DOC_TYPES.map((dt) => {
              const active = selectedType === dt.type;
              return (
                <div
                  key={dt.type}
                  onClick={() => setSelectedType(dt.type)}
                  className={`doc-select-card ${active ? 'active' : ''}`}
                >
                  <div
                    className="doc-select-icon-box"
                    style={{
                      background: active ? dt.color : `${dt.color}15`,
                      color: active ? '#ffffff' : dt.color,
                    }}
                  >
                    <i className={`bi ${dt.icon}`}></i>
                  </div>
                  <div className="doc-select-title">{dt.label}</div>
                  <div className="doc-select-hint">{dt.hint}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Step 2: Drag & Drop Zone */}
        <div>
          <div className="d-flex align-items-center justify-content-between mb-2">
            <span className="small fw-bold text-uppercase text-muted" style={{ fontSize: '0.74rem', letterSpacing: '0.05em' }}>
              <i className="bi bi-2-circle-fill text-primary me-1"></i> 2. Choose or Drop Document Files
            </span>
            <span className="text-muted small">Max 50MB per file</span>
          </div>

          <div
            className={`dropzone-enterprise ${isDragging ? 'dragging' : ''}`}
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

            <div className="d-flex flex-column align-items-center justify-content-center py-2">
              <div
                className="mb-3 d-flex align-items-center justify-content-center shadow-xs"
                style={{
                  width: '58px',
                  height: '58px',
                  borderRadius: '14px',
                  background: isDragging ? '#dbeafe' : '#eff6ff',
                  color: '#2563eb',
                  fontSize: '1.75rem',
                  border: '1px solid #bfdbfe',
                  transition: 'transform 0.2s ease',
                  transform: isDragging ? 'scale(1.1)' : 'scale(1)',
                }}
              >
                <i className="bi bi-cloud-arrow-up-fill"></i>
              </div>
              <div className="fw-bold text-slate-900 mb-1" style={{ fontSize: '1.05rem' }}>
                Drag & drop document files here, or <span className="text-primary text-decoration-underline" style={{ cursor: 'pointer' }}>browse computer</span>
              </div>
              <p className="text-muted small mb-3">
                Apache Tika verified binary files: PDF, Scanned Images (JPEG, PNG), Word (DOC, DOCX), and Plain Text
              </p>
              <div className="d-flex gap-2 flex-wrap justify-content-center">
                {['.JPG', '.PNG', '.PDF', '.DOCX', '.TXT'].map((f) => (
                  <span
                    key={f}
                    className="badge bg-white text-secondary border font-monospace shadow-xs"
                    style={{ fontSize: '0.72rem', fontWeight: 700, padding: '5px 9px' }}
                  >
                    {f}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Pre-Upload Queue Console */}
      {uploads.length > 0 && (
        <div className="card-enterprise overflow-hidden shadow-sm">
          <div className="datatable-toolbar">
            <div className="d-flex align-items-center gap-2">
              <span className="fw-bold text-slate-900">
                Upload Queue
              </span>
              <span className="badge bg-primary text-white font-monospace">
                {uploads.length} files
              </span>
              <span className="text-muted small font-monospace">
                ({formatSize(totalQueuedBytes)})
              </span>
            </div>

            <div className="d-flex gap-2">
              <button
                className="btn btn-sm btn-outline-secondary bg-white shadow-xs"
                onClick={() => setUploads([])}
                disabled={uploadingAll}
              >
                <i className="bi bi-trash3 me-1"></i> Clear All
              </button>
              <button
                className="btn btn-sm btn-primary btn-toolbar-action shadow-xs"
                onClick={startUpload}
                disabled={uploadingAll || uploads.every((u) => u.status === 'completed')}
              >
                {uploadingAll ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-1"></span>
                    <span>Extracting Batch...</span>
                  </>
                ) : (
                  <>
                    <i className="bi bi-play-circle-fill me-1"></i>
                    <span>Start Extraction ({uploads.filter((u) => u.status !== 'completed').length})</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="table-responsive">
            <table className="table-enterprise">
              <thead>
                <tr>
                  <th style={{ width: '40px' }} className="text-center">#</th>
                  <th>File Name</th>
                  <th>Format</th>
                  <th>Size</th>
                  <th>Document Classification</th>
                  <th style={{ minWidth: '150px' }}>Upload & OCR State</th>
                  <th className="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {uploads.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="text-center text-muted font-monospace" style={{ fontSize: '0.75rem' }}>
                      {idx + 1}
                    </td>
                    <td className="fw-semibold text-slate-900 text-truncate" style={{ maxWidth: '260px' }} title={item.file.name}>
                      <div className="d-flex align-items-center gap-2">
                        <i className="bi bi-file-earmark text-primary fs-6"></i>
                        <span className="text-truncate">{item.file.name}</span>
                      </div>
                    </td>
                    <td>{getExtBadge(item.file.name)}</td>
                    <td className="text-muted font-monospace" style={{ fontSize: '0.78rem' }}>
                      {formatSize(item.file.size)}
                    </td>
                    <td>
                      <select
                        className="form-select form-select-sm"
                        style={{ width: '160px', fontSize: '0.78rem', borderRadius: '6px' }}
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
                    <td>
                      {item.status === 'uploading' ? (
                        <div>
                          <div className="d-flex justify-content-between small text-muted font-monospace mb-1" style={{ fontSize: '0.7rem' }}>
                            <span>Uploading</span>
                            <span>{item.progress}%</span>
                          </div>
                          <div className="progress" style={{ height: '6px', borderRadius: '4px' }}>
                            <div
                              className="progress-bar progress-bar-striped progress-bar-animated bg-primary"
                              style={{ width: `${item.progress}%` }}
                            ></div>
                          </div>
                        </div>
                      ) : item.status === 'completed' ? (
                        <span className="badge bg-success-subtle text-success border border-success-subtle font-monospace px-2 py-1">
                          <i className="bi bi-check-circle-fill me-1"></i> Uploaded
                        </span>
                      ) : item.status === 'error' ? (
                        <span className="badge bg-danger-subtle text-danger border border-danger-subtle" title={item.errorMessage}>
                          <i className="bi bi-x-circle-fill me-1"></i> {item.errorMessage || 'Error'}
                        </span>
                      ) : (
                        <span className="badge bg-secondary-subtle text-secondary font-monospace">
                          <i className="bi bi-hourglass-split me-1"></i> Ready
                        </span>
                      )}
                    </td>
                    <td className="text-end">
                      {item.status === 'completed' && item.documentId ? (
                        <button
                          className="btn btn-sm btn-primary px-3 py-1 fw-bold shadow-xs d-inline-flex align-items-center gap-1"
                          style={{ fontSize: '0.76rem', borderRadius: '6px' }}
                          onClick={() => navigate(`/documents/${item.documentId}`)}
                        >
                          <span>View Result</span>
                          <i className="bi bi-arrow-right"></i>
                        </button>
                      ) : (
                        <button
                          className="btn btn-sm btn-outline-danger border-0 p-1"
                          onClick={() => removeItem(item.id)}
                          disabled={item.status === 'uploading'}
                          title="Remove from queue"
                        >
                          <i className="bi bi-trash"></i>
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
