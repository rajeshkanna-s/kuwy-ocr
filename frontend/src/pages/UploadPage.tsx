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

const DOCUMENT_CATEGORIES: { type: DocumentType; label: string; icon: string; color: string; desc: string }[] = [
  { type: 'AADHAR_CARD', label: 'Aadhar Card', icon: 'bi-person-badge-fill', color: '#2563eb', desc: 'UIDAI 12-digit ID, DOB, Address' },
  { type: 'PAN_CARD', label: 'PAN Card', icon: 'bi-credit-card-2-front-fill', color: '#4f46e5', desc: 'ITD 10-char alphanumeric, Father Name' },
  { type: 'RC_COPY', label: 'RC Copy', icon: 'bi-car-front-fill', color: '#7c3aed', desc: 'Registration, Chassis & Engine No' },
  { type: 'VOTER_ID', label: 'Voter ID', icon: 'bi-person-vcard-fill', color: '#0891b2', desc: 'EPIC No, Elector details' },
  { type: 'PASSPORT', label: 'Passport', icon: 'bi-passport-fill', color: '#059669', desc: 'Passport No, Expiry & MRZ' },
  { type: 'LICENCE_COPY', label: 'Licence Copy', icon: 'bi-card-text', color: '#d97706', desc: 'Driving Licence No, Validity' },
  { type: 'INVOICE_BILL', label: 'Invoice Bill', icon: 'bi-receipt-cutoff', color: '#e11d48', desc: 'Invoice No, Total Due, Vendor' },
  { type: 'DO_COPY', label: 'DO Copy', icon: 'bi-truck-front-fill', color: '#0d9488', desc: 'Delivery Order, Dealer & Vehicle' },
  { type: 'OTHERS', label: 'Others', icon: 'bi-file-earmark-text-fill', color: '#64748b', desc: 'General Text & Image OCR' },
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
      return `Unsupported format .${ext}. Allowed: JPG, PNG, PDF, TXT, DOC, DOCX.`;
    }
    if (file.size > 50 * 1024 * 1024) {
      return 'File exceeds maximum 50MB limit.';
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
        prev.map((u) => (u.id === item.id ? { ...u, status: 'uploading', progress: 15 } : u))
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

  const getFormatBadge = (filename: string) => {
    const ext = filename.split('.').pop()?.toUpperCase() || 'FILE';
    let bg = '#64748b';
    if (ext === 'PDF') bg = '#ef4444';
    if (['JPG', 'JPEG', 'PNG'].includes(ext)) bg = '#3b82f6';
    if (['DOC', 'DOCX'].includes(ext)) bg = '#2563eb';
    if (ext === 'TXT') bg = '#10b981';

    return (
      <span
        style={{
          backgroundColor: bg,
          color: '#ffffff',
          fontSize: '0.7rem',
          fontWeight: 700,
          padding: '2px 6px',
          borderRadius: '4px',
          letterSpacing: '0.04em',
        }}
      >
        {ext}
      </span>
    );
  };

  return (
    <div className="container-fluid px-lg-5 px-3 py-4">
      {/* Top Hero Banner */}
      <div className="text-center mb-4 pb-2">
        <div
          className="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill mb-2"
          style={{ background: '#eef2ff', border: '1px solid #c7d2fe', color: '#4338ca', fontSize: '0.8rem', fontWeight: 600 }}
        >
          <i className="bi bi-stars"></i>
          <span>Enterprise Document AI & High-Precision OCR</span>
        </div>
        <h2 className="fw-bolder tracking-tight text-slate-900 mb-2">
          Intelligent Document Processing & Extraction
        </h2>
        <p className="text-muted mx-auto" style={{ maxWidth: '640px', fontSize: '0.98rem' }}>
          Select document type, upload images or files, and automatically extract standardized identity and financial data with high-fidelity OCR.
        </p>
      </div>

      <div className="row g-4">
        {/* Main Column */}
        <div className="col-xl-8 col-lg-7">
          {/* Step 1: Document Classification Selection */}
          <div className="card-enterprise p-4 mb-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div>
                <h6 className="fw-bold mb-0 text-slate-900">
                  <span className="badge bg-primary me-2 rounded-circle px-2 py-1">1</span>
                  Select Document Classification
                </h6>
                <small className="text-muted">
                  Standardizes field extraction keys (e.g. <code>id</code>, <code>name</code>, <code>fatherName</code>, <code>dob</code>)
                </small>
              </div>
              <div className="d-flex align-items-center gap-2">
                <label className="small text-muted fw-semibold">Language:</label>
                <select
                  className="form-select form-select-sm"
                  style={{ width: '130px', borderRadius: '8px' }}
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  <option value="eng">English (eng)</option>
                  <option value="hin">Hindi (hin)</option>
                  <option value="tam">Tamil (tam)</option>
                </select>
              </div>
            </div>

            {/* Document Category Grid */}
            <div className="row g-2">
              {DOCUMENT_CATEGORIES.map((cat) => {
                const isSelected = selectedType === cat.type;
                return (
                  <div className="col-md-4 col-sm-6" key={cat.type}>
                    <div
                      className={`doc-type-pill ${isSelected ? 'selected' : ''}`}
                      onClick={() => setSelectedType(cat.type)}
                      style={{
                        padding: '12px 14px',
                        cursor: 'pointer',
                        borderColor: isSelected ? cat.color : undefined,
                        backgroundColor: isSelected ? `${cat.color}0D` : undefined,
                      }}
                    >
                      <div
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '8px',
                          background: `${cat.color}18`,
                          color: cat.color,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '1.15rem',
                          flexShrink: 0,
                        }}
                      >
                        <i className={`bi ${cat.icon}`}></i>
                      </div>
                      <div className="text-truncate">
                        <div className="fw-bold" style={{ color: isSelected ? cat.color : '#1e293b', fontSize: '0.88rem' }}>
                          {cat.label}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }} className="text-truncate">
                          {cat.desc}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Step 2: Modern Dropzone */}
          <div className="card-enterprise p-4 mb-4">
            <h6 className="fw-bold mb-3 text-slate-900">
              <span className="badge bg-primary me-2 rounded-circle px-2 py-1">2</span>
              Upload Document Files
            </h6>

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

              <div className="dropzone-icon-wrapper">
                <i className="bi bi-cloud-arrow-up-fill fs-1 text-primary"></i>
              </div>

              <h5 className="fw-bold text-slate-900 mb-1">
                Drop your documents here, or <span className="text-primary">browse files</span>
              </h5>
              <p className="text-muted small mb-3">
                Supports single or batch file uploads. High-resolution OCR pipeline with automatic binarization.
              </p>

              <div className="d-flex justify-content-center gap-2 flex-wrap">
                <span className="badge bg-light text-dark border">
                  <i className="bi bi-file-pdf text-danger me-1"></i> PDF
                </span>
                <span className="badge bg-light text-dark border">
                  <i className="bi bi-file-image text-primary me-1"></i> JPG / PNG
                </span>
                <span className="badge bg-light text-dark border">
                  <i className="bi bi-file-word text-info me-1"></i> DOC / DOCX
                </span>
                <span className="badge bg-light text-dark border">
                  <i className="bi bi-file-text text-success me-1"></i> TXT
                </span>
                <span className="badge bg-light text-secondary border">Up to 50MB</span>
              </div>
            </div>

            {/* Privacy & Storage Guarantee Banner */}
            <div className="d-flex align-items-center gap-2 mt-3 text-muted small px-2">
              <i className="bi bi-shield-check text-success fs-5"></i>
              <span>
                <strong>Storage Policy Guarantee:</strong> Raw binary files are automatically erased from disk post-extraction; all extracted text, pages, and metadata are safely saved in local MySQL.
              </span>
            </div>
          </div>

          {/* Step 3: Active Upload Queue */}
          {uploads.length > 0 && (
            <div className="card-enterprise p-4 mb-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div>
                  <h6 className="fw-bold mb-0 text-slate-900">
                    <span className="badge bg-primary me-2 rounded-circle px-2 py-1">3</span>
                    Selected Queue ({uploads.length} files)
                  </h6>
                  <small className="text-muted">Review document classifications before initiating OCR</small>
                </div>
                <div className="d-flex gap-2">
                  <button
                    className="btn btn-sm btn-outline-secondary"
                    onClick={() => setUploads([])}
                    disabled={uploadingAll}
                  >
                    Clear All
                  </button>
                  <button
                    className="btn btn-sm btn-primary px-3 fw-semibold d-flex align-items-center gap-2"
                    onClick={startUpload}
                    disabled={uploadingAll || uploads.every((u) => u.status === 'completed')}
                    style={{ background: 'linear-gradient(135deg, #2563eb, #4f46e5)', border: 'none' }}
                  >
                    {uploadingAll ? (
                      <>
                        <span className="spinner-border spinner-border-sm" role="status"></span>
                        <span>Extracting...</span>
                      </>
                    ) : (
                      <>
                        <i className="bi bi-lightning-charge-fill"></i>
                        <span>Start OCR Processing</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="d-flex flex-column gap-2">
                {uploads.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-3 border d-flex flex-column gap-2"
                    style={{ background: item.status === 'completed' ? '#f0fdf4' : '#ffffff' }}
                  >
                    <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                      <div className="d-flex align-items-center gap-2 text-truncate" style={{ maxWidth: '400px' }}>
                        {getFormatBadge(item.file.name)}
                        <span className="fw-semibold text-truncate text-slate-900" title={item.file.name}>
                          {item.file.name}
                        </span>
                        <span className="text-muted small">
                          ({(item.file.size / 1024).toFixed(1)} KB)
                        </span>
                      </div>

                      <div className="d-flex align-items-center gap-2">
                        {/* Type Selector per row */}
                        <select
                          className="form-select form-select-sm"
                          style={{ width: '150px', fontSize: '0.82rem' }}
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

                        {/* Status Chip */}
                        {item.status === 'completed' && item.documentId ? (
                          <button
                            className="btn btn-sm btn-success py-1 px-2.5 fw-semibold d-flex align-items-center gap-1"
                            onClick={() => navigate(`/documents/${item.documentId}`)}
                          >
                            <i className="bi bi-eye-fill"></i> View Result
                          </button>
                        ) : item.status === 'uploading' ? (
                          <span className="badge bg-primary-subtle text-primary border border-primary-subtle px-2 py-1.5">
                            Processing...
                          </span>
                        ) : item.status === 'error' ? (
                          <span className="badge bg-danger-subtle text-danger border border-danger-subtle px-2 py-1.5">
                            Error
                          </span>
                        ) : (
                          <span className="badge bg-secondary-subtle text-secondary px-2 py-1.5">
                            Ready
                          </span>
                        )}

                        <button
                          className="btn btn-sm text-danger border-0 p-1"
                          onClick={() => removeItem(item.id)}
                          disabled={item.status === 'uploading'}
                          title="Remove file"
                        >
                          <i className="bi bi-x-circle fs-5"></i>
                        </button>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    {item.status === 'uploading' && (
                      <div className="progress" style={{ height: '6px', borderRadius: '4px' }}>
                        <div
                          className="progress-bar progress-bar-striped progress-bar-animated bg-primary"
                          role="progressbar"
                          style={{ width: `${item.progress}%` }}
                        ></div>
                      </div>
                    )}

                    {/* Error display */}
                    {item.errorMessage && (
                      <div className="text-danger small d-flex align-items-center gap-1">
                        <i className="bi bi-exclamation-circle-fill"></i>
                        <span>{item.errorMessage}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar Info & Architecture */}
        <div className="col-xl-4 col-lg-5">
          {/* Accuracy & Processing Architecture */}
          <div className="card-enterprise p-4 mb-4">
            <h6 className="fw-bold text-slate-900 mb-3 d-flex align-items-center gap-2">
              <i className="bi bi-gear-wide-connected text-primary"></i>
              High-Precision OCR Pipeline
            </h6>
            <div className="d-flex flex-column gap-3 small">
              <div className="d-flex gap-3">
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    background: '#eff6ff',
                    color: '#2563eb',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  1
                </div>
                <div>
                  <strong className="text-slate-900">MIME & Quality Detection</strong>
                  <div className="text-muted">Apache Tika inspects true binary byte headers to guarantee file authenticity.</div>
                </div>
              </div>

              <div className="d-flex gap-3">
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    background: '#eef2ff',
                    color: '#4f46e5',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  2
                </div>
                <div>
                  <strong className="text-slate-900">Image Pre-Processing & 300 DPI</strong>
                  <div className="text-muted">PDFBox renders scans at 300 DPI; images undergo Otsu binarization and bicubic upscaling.</div>
                </div>
              </div>

              <div className="d-flex gap-3">
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    background: '#f0fdf4',
                    color: '#16a34a',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  3
                </div>
                <div>
                  <strong className="text-slate-900">Standardized Entity Extraction</strong>
                  <div className="text-muted">
                    Converts varied document formats into uniform keys: <code>id</code>, <code>name</code>, <code>dob</code>, <code>fatherName</code>.
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Metrics & System Health */}
          <div className="card-enterprise p-4">
            <h6 className="fw-bold text-slate-900 mb-3 d-flex align-items-center gap-2">
              <i className="bi bi-server text-indigo-600"></i>
              System Infrastructure
            </h6>
            <div className="d-flex flex-column gap-2 small">
              <div className="d-flex justify-content-between py-1.5 border-bottom">
                <span className="text-muted">OCR Engine</span>
                <span className="fw-semibold">Tess4J / Tesseract 5.x</span>
              </div>
              <div className="d-flex justify-content-between py-1.5 border-bottom">
                <span className="text-muted">Document Parsers</span>
                <span className="fw-semibold">PDFBox 3.0 + POI 5.3</span>
              </div>
              <div className="d-flex justify-content-between py-1.5 border-bottom">
                <span className="text-muted">Database Engine</span>
                <span className="fw-semibold text-primary">MySQL 8.0 (Flyway v2)</span>
              </div>
              <div className="d-flex justify-content-between py-1.5">
                <span className="text-muted">Audit Tracking</span>
                <span className="badge bg-success-subtle text-success border border-success-subtle">
                  API & Web Hit Counters
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
