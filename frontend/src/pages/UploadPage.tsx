import React, { useState, useRef } from 'react';
import type { DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, isAdminUser } from '../services/api';
import { DOCUMENT_TYPE_LABELS } from '../types';
import type { DocumentType, DocumentItem, KycPacketCheckResponse } from '../types';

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
}[] = [
    { type: 'AUTO', label: 'Auto-Detect', icon: 'bi-upc-scan', color: '#0f172a', hint: 'Auto-classify KYC type' },
    { type: 'AADHAR_CARD', label: 'Aadhaar Card', icon: 'bi-person-badge', color: '#2563eb', hint: '12-digit UIDAI, DOB' },
    { type: 'PAN_CARD', label: 'PAN Card', icon: 'bi-credit-card-2-front', color: '#4f46e5', hint: '10-char ITD number' },
    { type: 'RC_COPY', label: 'RC Copy', icon: 'bi-car-front', color: '#7c3aed', hint: 'Reg, Chassis & Engine' },
    { type: 'VOTER_ID', label: 'Voter ID', icon: 'bi-person-vcard', color: '#0891b2', hint: 'EPIC No, Elector' },
    { type: 'PASSPORT', label: 'Passport', icon: 'bi-passport', color: '#059669', hint: 'Passport No & MRZ' },
    { type: 'LICENCE_COPY', label: 'Licence Copy', icon: 'bi-card-heading', color: '#d97706', hint: 'Driving Licence No' },
    { type: 'INVOICE_BILL', label: 'Invoice / Bill', icon: 'bi-receipt', color: '#e11d48', hint: 'Invoice No & Total' },
    { type: 'DO_COPY', label: 'DO Copy', icon: 'bi-truck', color: '#0d9488', hint: 'Delivery Order & Deal' },
    { type: 'OTHERS', label: 'General / Others', icon: 'bi-file-earmark-text', color: '#475569', hint: 'Text & Multi-page' },
  ];

export const UploadPage: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedType, setSelectedType] = useState<DocumentType>('AUTO');
  const [language, setLanguage] = useState('eng');
  const [uploadingAll, setUploadingAll] = useState(false);

  // KYC Loan Packet Cross-Check State
  const [showPacketMatcher, setShowPacketMatcher] = useState(false);
  const [myCompletedDocs, setMyCompletedDocs] = useState<DocumentItem[]>([]);
  const [selectedPacketIds, setSelectedPacketIds] = useState<number[]>([]);
  const [packetChecking, setPacketChecking] = useState(false);
  const [packetResult, setPacketResult] = useState<KycPacketCheckResponse | null>(null);
  const [packetError, setPacketError] = useState<string | null>(null);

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

  const openPacketMatcher = async () => {
    setShowPacketMatcher(!showPacketMatcher);
    if (!showPacketMatcher) {
      setPacketError(null);
      try {
        const docs = await api.listMyDocuments({ status: 'COMPLETED' });
        setMyCompletedDocs(docs);
        const queuedCompletedIds = uploads
          .filter((u) => u.status === 'completed' && u.documentId)
          .map((u) => u.documentId!);
        if (queuedCompletedIds.length >= 2) {
          setSelectedPacketIds(queuedCompletedIds);
        } else if (docs.length >= 2 && selectedPacketIds.length === 0) {
          setSelectedPacketIds(docs.slice(0, Math.min(4, docs.length)).map((d) => d.id));
        }
      } catch (err: any) {
        setPacketError(err.response?.data?.message || err.message || 'Could not load completed documents');
      }
    }
  };

  const togglePacketDocSelection = (docId: number) => {
    setSelectedPacketIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const runKycPacketCrossCheck = async () => {
    if (selectedPacketIds.length < 2) {
      setPacketError('Please select at least 2 completed documents (e.g., Aadhaar + PAN + RC Copy).');
      return;
    }
    setPacketChecking(true);
    setPacketError(null);
    try {
      const res = await api.checkKycPacket(selectedPacketIds);
      setPacketResult(res);
    } catch (err: any) {
      setPacketError(err.response?.data?.message || err.message || 'Packet cross-check failed');
    } finally {
      setPacketChecking(false);
    }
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
          padding: '2px 6px',
          borderRadius: '4px',
          fontFamily: 'var(--font-mono)',
        }}
      >
        .{ext}
      </span>
    );
  };

  const totalQueuedBytes = uploads.reduce((acc, u) => acc + u.file.size, 0);
  const pendingCount = uploads.filter((u) => u.status !== 'completed' && u.status !== 'error').length;

  return (
    <div className="container-fluid px-lg-4 px-3 py-2 py-lg-3 upload-onepage-wrapper animate-fade-in">
      {/* Sleek Command Header Bar */}
      <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2 pb-1">
        <div className="d-flex align-items-center gap-2">
          <div
            className="d-flex align-items-center justify-content-center bg-primary text-white shadow-xs"
            style={{ width: '34px', height: '34px', borderRadius: '9px', fontSize: '1.15rem' }}
          >
            <i className="bi bi-cloud-arrow-up"></i>
          </div>
          <div>
            <div className="d-flex align-items-center gap-2">
              <h5 className="fw-bold mb-0 text-slate-900" style={{ letterSpacing: '-0.01em' }}>
                Intelligent Document Ingestion
              </h5>
              <span className="badge bg-success-subtle text-success border border-success-subtle font-monospace d-none d-sm-inline" style={{ fontSize: '0.66rem' }}>
                Tess4J 5.13 • Active
              </span>
            </div>
            <div className="text-muted small d-none d-md-block" style={{ fontSize: '0.74rem' }}>
              Select classification, choose language, and drop files for immediate OCR extraction.
            </div>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2">
          {/* Recognition Language Pill */}
          <div className="d-flex align-items-center gap-1 bg-white border rounded-3 px-2 py-1 shadow-xs">
            <i className="bi bi-translate text-primary" style={{ fontSize: '0.85rem' }}></i>
            <span className="small text-muted fw-semibold me-1" style={{ fontSize: '0.76rem' }}>Language:</span>
            <select
              className="form-select form-select-sm border-0 bg-transparent fw-bold text-slate-900"
              style={{ width: '135px', fontSize: '0.78rem', padding: '1px 4px' }}
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="eng">English (eng)</option>
              <option value="tam">Tamil (தமிழ்)</option>
              <option value="hin">Hindi (हिन्दी)</option>
            </select>
          </div>

          <button
            type="button"
            className={`btn btn-toolbar-action shadow-xs py-1 px-2 ${showPacketMatcher ? 'btn-primary' : 'btn-outline-primary bg-white'}`}
            style={{ fontSize: '0.78rem' }}
            onClick={openPacketMatcher}
            title="Cross-check Aadhaar + PAN + RC Copy + DO Copy for Name/DOB/Chassis consistency"
          >
            <i className="bi bi-shield-check"></i>
            <span>Loan Packet Matcher</span>
          </button>

          <button
            type="button"
            className="btn btn-outline-secondary btn-toolbar-action bg-white shadow-xs py-1 px-2"
            style={{ fontSize: '0.78rem' }}
            onClick={() => navigate('/my-documents')}
          >
            <i className="bi bi-collection text-primary"></i>
            <span>My Uploads</span>
          </button>

          {isAdminUser() && (
            <button
              className="btn btn-outline-secondary btn-toolbar-action bg-white shadow-xs py-1 px-2"
              style={{ fontSize: '0.78rem' }}
              onClick={() => navigate('/documents')}
            >
              <i className="bi bi-folder2-open text-primary"></i>
              <span>Repository</span>
            </button>
          )}
        </div>
      </div>

      {/* KYC Loan Packet Cross-Check Drawer */}
      {showPacketMatcher && (
        <div className="card-enterprise p-3 mb-3 border-primary shadow-sm animate-fade-in" style={{ background: '#f8fafc' }}>
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 pb-2 mb-3 border-bottom">
            <div>
              <h6 className="fw-bold mb-0 text-slate-900 d-flex align-items-center gap-2">
                <i className="bi bi-patch-check-fill text-primary"></i>
                <span>Multi-Document KYC & Loan Packet Cross-Check</span>
                <span className="badge bg-primary-subtle text-primary border border-primary-subtle font-monospace" style={{ fontSize: '0.68rem' }}>
                  Verhoeff + PAN + RTO + Fuzzy Match
                </span>
              </h6>
              <div className="text-muted small" style={{ fontSize: '0.75rem' }}>
                Select 2 or more processed KYC/Loan documents (Aadhaar, PAN, RC Copy, DO Copy, DL) to verify Name, DOB, Father Name, Address, and Chassis consistency.
              </div>
            </div>
            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-sm btn-primary fw-bold px-3"
                disabled={packetChecking || selectedPacketIds.length < 2}
                onClick={runKycPacketCrossCheck}
              >
                {packetChecking ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-1"></span>
                    <span>Cross-Checking...</span>
                  </>
                ) : (
                  <>
                    <i className="bi bi-check2-all me-1"></i>
                    <span>Compare Selected ({selectedPacketIds.length})</span>
                  </>
                )}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary bg-white"
                onClick={() => setShowPacketMatcher(false)}
              >
                Close
              </button>
            </div>
          </div>

          {packetError && (
            <div className="alert alert-danger py-2 px-3 small mb-2">{packetError}</div>
          )}

          {/* Document Selector Pills */}
          <div className="d-flex flex-wrap gap-2 mb-3">
            {myCompletedDocs.length === 0 ? (
              <span className="text-muted small">
                No completed OCR documents found yet. Upload 2+ documents below and click &quot;Start Extraction&quot; first.
              </span>
            ) : (
              myCompletedDocs.slice(0, 12).map((doc) => {
                const checked = selectedPacketIds.includes(doc.id);
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => togglePacketDocSelection(doc.id)}
                    className={`btn btn-sm d-inline-flex align-items-center gap-2 ${checked ? 'btn-primary shadow-xs' : 'btn-outline-secondary bg-white'
                      }`}
                    style={{ fontSize: '0.75rem', borderRadius: '8px' }}
                  >
                    <i className={`bi ${checked ? 'bi-check-square-fill' : 'bi-square'}`}></i>
                    <span className="font-monospace">#{doc.id}</span>
                    <span className="fw-semibold text-truncate" style={{ maxWidth: '160px' }}>{doc.originalFileName}</span>
                    <span className="badge bg-light text-dark border" style={{ fontSize: '0.65rem' }}>
                      {DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {packetResult && (
            <div className="bg-white rounded-3 border p-3">
              <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3 pb-2 border-bottom">
                <div className="d-flex align-items-center gap-2">
                  <span
                    className={`badge px-3 py-2 fw-bold ${packetResult.overallStatus === 'APPROVED'
                        ? 'bg-success text-white'
                        : packetResult.overallStatus === 'REVIEW_REQUIRED'
                          ? 'bg-warning text-dark'
                          : 'bg-danger text-white'
                      }`}
                  >
                    {packetResult.overallStatus === 'APPROVED'
                      ? 'PACKET CONSISTENT — APPROVED'
                      : packetResult.overallStatus === 'REVIEW_REQUIRED'
                        ? 'PARTIAL VARIATION — REVIEW REQUIRED'
                        : 'DISCREPANCY DETECTED — MISMATCH'}
                  </span>
                  <span className="fw-bold text-slate-900 font-monospace">
                    Compatibility Score: {packetResult.matchScorePercent}%
                  </span>
                </div>
                <span className="text-muted small font-monospace">
                  {packetResult.totalDocumentsChecked} Documents Analyzed
                </span>
              </div>

              {/* Per-Document Checksum Status */}
              <div className="row g-2 mb-3">
                {packetResult.documents.map((d) => (
                  <div className="col-md-3 col-sm-6" key={d.documentId}>
                    <div className="p-2 rounded border bg-light h-100" style={{ fontSize: '0.75rem' }}>
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <span className="badge bg-dark font-monospace">#{d.documentId}</span>
                        <span className={`badge ${d.checksumValid ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'}`}>
                          {d.checksumValid ? 'Checksum OK' : 'Format/Checksum Alert'}
                        </span>
                      </div>
                      <div className="fw-bold text-truncate">{d.documentType}</div>
                      <div className="font-monospace text-primary small">{d.primaryId || 'No ID'}</div>
                      <div className="text-muted text-truncate">{d.holderName || 'No Name'}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Field Comparison Table */}
              <div className="table-responsive mb-2">
                <table className="table table-sm table-bordered align-middle mb-0" style={{ fontSize: '0.76rem' }}>
                  <thead className="table-light">
                    <tr>
                      <th>KYC Attribute</th>
                      <th>Status</th>
                      <th>Similarity</th>
                      <th>Extracted Values Across Packet</th>
                      <th>Assessment Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {packetResult.fieldComparisons.map((row, i) => (
                      <tr key={i}>
                        <td className="fw-bold">{row.fieldName}</td>
                        <td>
                          <span
                            className={`badge ${row.status === 'MATCH'
                                ? 'bg-success-subtle text-success'
                                : row.status === 'PARTIAL_MATCH'
                                  ? 'bg-warning-subtle text-warning-emphasis'
                                  : row.status === 'MISMATCH'
                                    ? 'bg-danger-subtle text-danger'
                                    : 'bg-secondary-subtle text-secondary'
                              }`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="font-monospace fw-bold">{row.similarityPercent}%</td>
                        <td>
                          {Object.entries(row.valuesByDocument).map(([docLabel, val]) => (
                            <div key={docLabel}>
                              <span className="text-muted">{docLabel}:</span>{' '}
                              <span className="fw-semibold font-monospace">{val}</span>
                            </div>
                          ))}
                        </td>
                        <td className="text-muted">{row.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {packetResult.discrepancies.length > 0 && (
                <div className="alert alert-warning py-2 px-3 mb-0 small">
                  <div className="fw-bold mb-1">Discrepancies Flagged Before Approval:</div>
                  <ul className="mb-0 ps-3">
                    {packetResult.discrepancies.map((d, idx) => (
                      <li key={idx}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Main 2-Column Split Workspace (Equal Height, Fits Desktop Viewport) */}
      <div className="row g-3 align-items-stretch upload-workspace-row">
        {/* Left Column: Classification Palette */}
        <div className="col-lg-5 col-xl-5 upload-workspace-col">
          <div className="card-enterprise upload-panel-card p-3 shadow-xs">
            <div className="d-flex align-items-center justify-content-between mb-2 pb-1 border-bottom">
              <span className="small fw-bold text-uppercase text-slate-700" style={{ fontSize: '0.72rem', letterSpacing: '0.04em' }}>
                <i className="bi bi-1-circle-fill text-primary me-1"></i> 1. Document Classification
              </span>
              <span
                className="badge font-monospace"
                style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', fontSize: '0.7rem' }}
              >
                {DOCUMENT_TYPE_LABELS[selectedType]}
              </span>
            </div>

            {/* 3x3 Compact Grid of Document Types */}
            <div className="upload-panel-body">
              <div className="doc-grid-compact mb-2">
                {DOC_TYPES.map((dt) => {
                  const active = selectedType === dt.type;
                  return (
                    <div
                      key={dt.type}
                      onClick={() => setSelectedType(dt.type)}
                      className={`doc-compact-card ${active ? 'active' : ''}`}
                      title={`${dt.label} - ${dt.hint}`}
                    >
                      <div
                        className="doc-compact-icon"
                        style={{
                          background: active ? dt.color : `${dt.color}15`,
                          color: active ? '#ffffff' : dt.color,
                        }}
                      >
                        <i className={`bi ${dt.icon}`}></i>
                      </div>
                      <div className="doc-compact-info">
                        <div className="doc-compact-title">{dt.label}</div>
                        <div className="doc-compact-hint">{dt.hint}</div>
                      </div>
                      {active && (
                        <i className="bi bi-check-circle-fill doc-compact-check"></i>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Classification Footer / Security Note */}
            <div className="pt-2 border-top d-flex align-items-center justify-content-between text-muted" style={{ fontSize: '0.7rem' }}>
              <span className="d-flex align-items-center gap-1">
                <i className="bi bi-shield-check text-success"></i>
                <span>Apache Tika Binary MIME Validated</span>
              </span>
              <span className="font-monospace">Tess4J 5.13 • Max 50MB</span>
            </div>
          </div>
        </div>

        {/* Right Column: File Dropzone & Ingestion Console */}
        <div className="col-lg-7 col-xl-7 upload-workspace-col">
          <div className="card-enterprise upload-panel-card p-3 shadow-xs">
            <div className="d-flex align-items-center justify-content-between mb-2 pb-1 border-bottom">
              <span className="small fw-bold text-uppercase text-slate-700" style={{ fontSize: '0.72rem', letterSpacing: '0.04em' }}>
                <i className="bi bi-2-circle-fill text-primary me-1"></i> 2. File Upload & Processing
              </span>
              <span className="text-muted small font-monospace" style={{ fontSize: '0.7rem' }}>
                {uploads.length > 0 ? `${uploads.length} item(s) selected` : 'Drag & drop or click'}
              </span>
            </div>

            <input
              type="file"
              ref={fileInputRef}
              style={{ display: 'none' }}
              multiple
              accept=".jpg,.jpeg,.png,.pdf,.txt,.doc,.docx"
              onChange={(e) => handleFiles(e.target.files)}
            />

            <div className="upload-panel-body">
              {/* Scenario A: Empty State -> Medium Balanced Dropzone */}
              {uploads.length === 0 ? (
                <>
                  <div
                    className={`dropzone-compact-empty mb-2 ${isDragging ? 'dragging' : ''}`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <div
                      className="mb-2 d-flex align-items-center justify-content-center shadow-xs dropzone-icon-anim"
                      style={{
                        width: '48px',
                        height: '48px',
                        borderRadius: '12px',
                        background: isDragging ? '#dbeafe' : 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
                        color: '#2563eb',
                        fontSize: '1.4rem',
                        border: '1px solid #bfdbfe',
                        transition: 'transform 0.2s ease',
                        transform: isDragging ? 'scale(1.12)' : 'scale(1)',
                      }}
                    >
                      <i className="bi bi-cloud-arrow-up-fill"></i>
                    </div>
                    <div className="fw-bold text-slate-900 mb-1" style={{ fontSize: '0.94rem' }}>
                      <span className="d-none d-md-inline">Drag &amp; drop files here, or </span>
                      <span className="d-md-none">Tap to choose files, take photo, or </span>
                      <span className="text-primary text-decoration-underline" style={{ cursor: 'pointer' }}>browse computer</span>
                    </div>
                    <p className="text-muted small mb-2 text-center" style={{ fontSize: '0.75rem', maxWidth: '400px' }}>
                      Supports scanned identity cards, documents, vehicle registers, PDFs, and invoices up to 50MB.
                    </p>
                    <div className="d-flex gap-1 flex-wrap justify-content-center">
                      {['.JPG', '.PNG', '.PDF', '.DOCX', '.TXT'].map((f) => (
                        <span
                          key={f}
                          className="badge bg-white text-secondary border font-monospace shadow-xs"
                          style={{ fontSize: '0.68rem', fontWeight: 700, padding: '3px 7px' }}
                        >
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="pt-2 border-top d-flex align-items-center justify-content-between text-muted" style={{ fontSize: '0.7rem' }}>
                    <span className="d-flex align-items-center gap-1">
                      <i className="bi bi-sliders text-primary"></i>
                      <span>Auto-Deskew, Contrast Boost &amp; Checksum Validation</span>
                    </span>
                    <span className="font-monospace">Multi-file Queue Ready</span>
                  </div>
                </>
              ) : (
                /* Scenario B: Files Present -> Compact Drop Strip + Scrollable Queue Table */
                <div className="d-flex flex-column h-100">
                  {/* Compact Drop Strip to add more */}
                  <div
                    className={`dropzone-compact-mini ${isDragging ? 'dragging' : ''}`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <i className="bi bi-cloud-plus-fill"></i>
                    <span>Tap or drag more files here to add</span>
                  </div>

                  {/* Scrollable Queue Table */}
                  <div className="upload-queue-scrollable table-responsive mb-2">
                    <table className="table table-sm table-hover align-middle mb-0" style={{ fontSize: '0.78rem' }}>
                      <thead className="table-light sticky-top">
                        <tr>
                          <th style={{ width: '32px' }} className="text-center">#</th>
                          <th>File Name</th>
                          <th>Format</th>
                          <th>Size</th>
                          <th>Classification</th>
                          <th style={{ minWidth: '120px' }}>Status</th>
                          <th className="text-end" style={{ width: '90px' }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {uploads.map((item, idx) => (
                          <tr key={item.id}>
                            <td className="text-center text-muted font-monospace" style={{ fontSize: '0.72rem' }}>
                              {idx + 1}
                            </td>
                            <td className="fw-semibold text-slate-900 text-truncate" style={{ maxWidth: '180px' }} title={item.file.name}>
                              <div className="d-flex align-items-center gap-1">
                                <i className="bi bi-file-earmark text-primary"></i>
                                <span className="text-truncate">{item.file.name}</span>
                              </div>
                            </td>
                            <td>{getExtBadge(item.file.name)}</td>
                            <td className="text-muted font-monospace" style={{ fontSize: '0.72rem' }}>
                              {formatSize(item.file.size)}
                            </td>
                            <td>
                              <select
                                className="form-select form-select-sm"
                                style={{ width: '130px', fontSize: '0.72rem', padding: '1px 4px', borderRadius: '5px' }}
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
                                  <div className="d-flex justify-content-between small text-muted font-monospace" style={{ fontSize: '0.65rem' }}>
                                    <span>OCR</span>
                                    <span>{item.progress}%</span>
                                  </div>
                                  <div className="progress" style={{ height: '4px', borderRadius: '2px' }}>
                                    <div
                                      className="progress-bar progress-bar-striped progress-bar-animated bg-primary"
                                      style={{ width: `${item.progress}%` }}
                                    ></div>
                                  </div>
                                </div>
                              ) : item.status === 'completed' ? (
                                <span className="badge bg-success-subtle text-success border border-success-subtle font-monospace py-1 px-2" style={{ fontSize: '0.68rem' }}>
                                  <i className="bi bi-check-circle-fill me-1"></i> Completed
                                </span>
                              ) : item.status === 'error' ? (
                                <span className="badge bg-danger-subtle text-danger border border-danger-subtle" style={{ fontSize: '0.68rem' }} title={item.errorMessage}>
                                  <i className="bi bi-x-circle-fill me-1"></i> Error
                                </span>
                              ) : (
                                <span className="badge bg-secondary-subtle text-secondary font-monospace" style={{ fontSize: '0.68rem' }}>
                                  <i className="bi bi-hourglass-split me-1"></i> Ready
                                </span>
                              )}
                            </td>
                            <td className="text-end">
                              {item.status === 'completed' && item.documentId ? (
                                <button
                                  className="btn btn-sm btn-primary px-2 py-0 fw-bold shadow-xs d-inline-flex align-items-center gap-1"
                                  style={{ fontSize: '0.72rem', borderRadius: '5px', height: '26px' }}
                                  onClick={() => navigate(`/documents/${item.documentId}`)}
                                >
                                  <span>View</span>
                                  <i className="bi bi-arrow-right"></i>
                                </button>
                              ) : (
                                <button
                                  className="btn btn-sm btn-outline-danger border-0 p-0 px-1"
                                  onClick={() => removeItem(item.id)}
                                  disabled={item.status === 'uploading'}
                                  title="Remove"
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

                  {/* Queue Action Footer */}
                  <div className="pt-2 border-top d-flex align-items-center justify-content-between flex-wrap gap-2">
                    <div className="text-muted font-monospace small" style={{ fontSize: '0.72rem' }}>
                      <span className="fw-bold text-slate-900">{uploads.length} files</span> • Total {formatSize(totalQueuedBytes)}
                    </div>

                    <div className="d-flex gap-2">
                      <button
                        className="btn btn-sm btn-outline-secondary bg-white py-1 px-2.5 shadow-xs transition-all"
                        style={{ fontSize: '0.75rem', borderRadius: '8px' }}
                        onClick={() => setUploads([])}
                        disabled={uploadingAll}
                      >
                        <i className="bi bi-trash3 me-1"></i> Clear
                      </button>
                      <button
                        className="btn btn-sm btn-primary py-1.5 px-3.5 shadow-sm fw-bold d-inline-flex align-items-center gap-1.5 transition-all"
                        style={{
                          fontSize: '0.8rem',
                          borderRadius: '8px',
                          background: pendingCount > 0 ? 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)' : undefined,
                          boxShadow: pendingCount > 0 ? '0 2px 10px rgba(37, 99, 235, 0.35)' : undefined,
                        }}
                        onClick={startUpload}
                        disabled={uploadingAll || pendingCount === 0}
                      >
                        {uploadingAll ? (
                          <>
                            <span className="spinner-border spinner-border-sm me-1"></span>
                            <span>Extracting Text & KYC...</span>
                          </>
                        ) : (
                          <>
                            <i className="bi bi-lightning-charge-fill text-warning"></i>
                            <span>Start Extraction ({pendingCount})</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
