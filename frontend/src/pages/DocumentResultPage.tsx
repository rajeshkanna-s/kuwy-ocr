import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import type { DocumentItem, OcrResult, AuditLog, ExtractedFields } from '../types';
import { DOCUMENT_TYPE_LABELS } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { ConfidenceBar } from '../components/ConfidenceBar';
import { formatDuration } from '../utils/duration';

export const DocumentResultPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const docId = Number(id);

  const [document, setDocument] = useState<DocumentItem | null>(null);
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'fields' | 'text' | 'pages' | 'json' | 'audit'>('fields');
  const [selectedPageNum, setSelectedPageNum] = useState(1);
  const [textSearch, setTextSearch] = useState('');
  const [copied, setCopied] = useState(false);
  const [retrying, setRetrying] = useState(false);

  // Field Edit State
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<ExtractedFields>({
    id: null,
    name: null,
    firstName: null,
    lastName: null,
    fatherName: null,
    dob: null,
    gender: null,
    address: null,
    issueDate: null,
    expiryDate: null,
    documentType: 'OTHERS',
    extraFields: {},
  });
  const [savingFields, setSavingFields] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const loadData = async () => {
    if (isNaN(docId)) return;
    try {
      const doc = await api.getDocument(docId);
      setDocument(doc);

      if (doc.status === 'COMPLETED') {
        const res = await api.getOcrResult(docId);
        setOcrResult(res);
        if (res.extractedFields) {
          setEditForm(res.extractedFields);
        }
      }

      const logs = await api.getDocumentAuditLogs(docId);
      setAuditLogs(logs);
      setError(null);
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to fetch document');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [docId]);

  useEffect(() => {
    // Poll continuously while document is in any non-terminal state (UPLOADED, QUEUED, PROCESSING)
    if (!document || document.status === 'COMPLETED' || document.status === 'FAILED') return;
    const interval = setInterval(() => {
      loadData();
    }, 2000);
    return () => clearInterval(interval);
  }, [document?.status]);

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await api.retryProcessing(docId);
      await loadData();
    } catch (err: any) {
      alert('Reprocessing failed: ' + (err.message || 'Unknown error'));
    } finally {
      setRetrying(false);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveFields = async () => {
    setSavingFields(true);
    try {
      const updated = await api.updateExtractedFields(docId, editForm);
      setOcrResult(updated);
      setIsEditing(false);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
      const logs = await api.getDocumentAuditLogs(docId);
      setAuditLogs(logs);
    } catch (err: any) {
      alert('Failed to save corrections: ' + (err.message || 'Unknown error'));
    } finally {
      setSavingFields(false);
    }
  };

  const getFileExtension = (filename: string): string => {
    const parts = (filename || '').split('.');
    return parts.length > 1 ? parts.pop()!.toUpperCase() : 'FILE';
  };

  const formatFileSize = (bytes: number): string => {
    if (!bytes) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const highlightedText = useMemo(() => {
    const raw = ocrResult?.fullText || '';
    if (!textSearch.trim()) return raw;
    const parts = raw.split(new RegExp(`(${textSearch})`, 'gi'));
    return parts.map((part, i) =>
      part.toLowerCase() === textSearch.toLowerCase() ? (
        <mark key={i} className="highlight-search">{part}</mark>
      ) : (
        part
      )
    );
  }, [ocrResult?.fullText, textSearch]);

  const selectedPage = useMemo(() => {
    if (!ocrResult || !ocrResult.pages || ocrResult.pages.length === 0) return null;
    return ocrResult.pages.find((p) => p.pageNumber === selectedPageNum) || ocrResult.pages[0];
  }, [ocrResult, selectedPageNum]);

  const duration = useMemo(
    () => formatDuration(ocrResult?.processingTimeMs),
    [ocrResult?.processingTimeMs]
  );

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border spinner-border-sm text-primary me-2"></div>
        <span className="text-muted fw-semibold">Loading document...</span>
      </div>
    );
  }

  if (error || !document) {
    return (
      <div className="container py-4">
        <div className="card-enterprise p-4 text-center">
          <h5 className="fw-bold text-danger">Document Not Found</h5>
          <p className="text-muted small mb-3">{error}</p>
          <button className="btn btn-sm btn-outline-secondary" onClick={() => navigate('/documents')}>
            Back to Repository
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container-fluid px-lg-4 px-3 py-3">
      {/* Executive Page Header */}
      <div className="page-header-bar">
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <button
            className="btn btn-outline-secondary btn-toolbar-action bg-white"
            onClick={() => navigate('/documents')}
          >
            <i className="bi bi-arrow-left"></i>
            <span>Repository</span>
          </button>
          <span className="badge bg-dark font-monospace">#{document.id}</span>
          <h5 className="fw-bold mb-0 text-slate-900 text-truncate" style={{ maxWidth: '320px' }}>
            {document.originalFileName}
          </h5>
          <span className="badge bg-primary-subtle text-primary border border-primary-subtle font-monospace">
            .{getFileExtension(document.originalFileName)}
          </span>
          <span className="badge border" style={{ background: '#eef2ff', color: '#4338ca' }}>
            {DOCUMENT_TYPE_LABELS[document.documentType] || document.documentType}
          </span>
          <StatusBadge status={document.status} />
          {ocrResult && (
            <span
              className="badge d-inline-flex align-items-center gap-1 border"
              style={{
                background: '#f5f3ff',
                color: '#6d28d9',
                borderColor: '#ddd6fe',
                fontSize: '0.78rem',
                padding: '4px 8px',
              }}
              title={duration.fullLabel}
            >
              <i className="bi bi-stopwatch"></i>
              <strong className="font-monospace">{duration.primary}</strong>
              <span className="opacity-75">({duration.minutesAndSeconds})</span>
            </span>
          )}
        </div>

        <div className="d-flex gap-2 flex-wrap">
          {document.status === 'COMPLETED' && (
            <>
              <button
                className="btn btn-outline-secondary btn-toolbar-action bg-white"
                onClick={() => api.downloadResult(docId, 'txt', document.originalFileName)}
              >
                <i className="bi bi-filetype-txt"></i>
                <span>TXT</span>
              </button>
              <button
                className="btn btn-outline-secondary btn-toolbar-action bg-white"
                onClick={() => api.downloadResult(docId, 'json', document.originalFileName)}
              >
                <i className="bi bi-filetype-json"></i>
                <span>JSON</span>
              </button>
            </>
          )}
          <button
            className="btn btn-outline-warning btn-toolbar-action bg-white"
            onClick={handleRetry}
            disabled={retrying}
          >
            <i className="bi bi-arrow-clockwise"></i>
            <span>{retrying ? 'Running...' : 'Reprocess'}</span>
          </button>
        </div>
      </div>

      {/* Executive 6-Column Metadata & Telemetry Strip */}
      <div className="row g-3 mb-3">
        <div className="col-xl-2 col-md-4 col-6">
          <div className="kpi-card accent-blue">
            <div className="kpi-header">
              <span className="kpi-label">Format & MIME</span>
              <span className="kpi-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                <i className="bi bi-file-earmark-code"></i>
              </span>
            </div>
            <div className="kpi-body">
              <span className="fw-bold text-slate-900">.{getFileExtension(document.originalFileName)}</span>
              <span className="kpi-subtext font-monospace">{document.fileType}</span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="kpi-card accent-slate">
            <div className="kpi-header">
              <span className="kpi-label">File Size</span>
              <span className="kpi-icon" style={{ background: '#f1f5f9', color: '#334155' }}>
                <i className="bi bi-hdd"></i>
              </span>
            </div>
            <div className="kpi-body">
              <span className="fw-bold font-monospace text-slate-900">{formatFileSize(document.fileSize)}</span>
              <span className="kpi-subtext font-monospace">{(document.fileSize || 0).toLocaleString()} B</span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="kpi-card accent-emerald">
            <div className="kpi-header">
              <span className="kpi-label">OCR Confidence</span>
              <span className="kpi-icon" style={{ background: '#ecfdf5', color: '#059669' }}>
                <i className="bi bi-bullseye"></i>
              </span>
            </div>
            <div className="d-flex align-items-center gap-2">
              <span className="fw-bolder text-slate-900">
                {ocrResult ? `${ocrResult.averageConfidence.toFixed(1)}%` : '-'}
              </span>
              {ocrResult && (
                <div className="flex-grow-1">
                  <ConfidenceBar confidence={ocrResult.averageConfidence} />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="kpi-card accent-indigo">
            <div className="kpi-header">
              <span className="kpi-label">API Response Time</span>
              <span className="kpi-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
                <i className="bi bi-stopwatch-fill"></i>
              </span>
            </div>
            <div className="kpi-body">
              <span
                className="fw-bolder font-monospace text-slate-900"
                style={{ fontSize: '1.25rem', letterSpacing: '-0.02em' }}
                title={duration.fullLabel}
              >
                {duration.primary}
              </span>
              <span className="kpi-subtext font-monospace text-indigo" title={duration.fullLabel}>
                {duration.minutesAndSeconds} • {duration.rawMs}
              </span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="kpi-card accent-amber">
            <div className="kpi-header">
              <span className="kpi-label">Extraction Runs</span>
              <span className="kpi-icon" style={{ background: '#fffbeb', color: '#d97706' }}>
                <i className="bi bi-cpu"></i>
              </span>
            </div>
            <div className="kpi-body">
              <span className="fw-bold font-monospace text-primary">{document.extractionCount || 1}x</span>
              <span className="kpi-subtext">Executed</span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="kpi-card accent-blue">
            <div className="kpi-header">
              <span className="kpi-label">Access Hits</span>
              <span className="kpi-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                <i className="bi bi-activity"></i>
              </span>
            </div>
            <div className="kpi-body">
              <span className="fw-bold font-monospace text-primary">{document.apiAccessCount} API</span>
              <span className="kpi-subtext font-monospace text-success">{document.frontendAccessCount} Web</span>
            </div>
          </div>
        </div>
      </div>

      {/* Slim Toast when saved */}
      {savedSuccess && (
        <div className="alert alert-success py-2 px-3 mb-3 small d-flex align-items-center gap-2">
          <i className="bi bi-check-circle-fill"></i>
          <span>Standardized fields updated and saved to database.</span>
        </div>
      )}

      {/* Live Processing / Polling Card when OCR is active */}
      {document.status !== 'COMPLETED' && document.status !== 'FAILED' && (
        <div
          className="card border-0 shadow-sm p-4 text-center mb-4"
          style={{ background: 'linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%)', borderRadius: '12px' }}
        >
          <div className="spinner-border text-primary mb-3" style={{ width: '2.5rem', height: '2.5rem' }} role="status">
            <span className="visually-hidden">Processing...</span>
          </div>
          <h5 className="fw-bold text-slate-800 mb-1">OCR Processing in Progress</h5>
          <p className="text-muted small mb-3">
            Your file was uploaded successfully. High-precision OCR is running in the background. This page updates automatically when extraction completes.
          </p>
          <div className="d-flex justify-content-center align-items-center gap-2">
            <span className="badge bg-primary-subtle text-primary border border-primary-subtle font-monospace px-3 py-2">
              Status: {document.status} • Polling live every 2s
            </span>
          </div>
        </div>
      )}

      {/* Failure Notification with Retry when FAILED */}
      {document.status === 'FAILED' && (
        <div
          className="alert alert-danger border-0 shadow-sm p-4 mb-4"
          style={{ borderRadius: '12px' }}
        >
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-3">
            <div>
              <div className="d-flex align-items-center gap-2 mb-1">
                <i className="bi bi-exclamation-triangle-fill fs-5 text-danger"></i>
                <h6 className="fw-bold text-danger mb-0">OCR Processing Failed</h6>
              </div>
              <p className="text-danger small mb-0 opacity-85">
                {document.errorMessage || 'An error occurred during OCR extraction. You can retry processing below.'}
              </p>
            </div>
            <button
              className="btn btn-danger btn-sm d-inline-flex align-items-center gap-2 px-3 fw-semibold shadow-sm"
              onClick={handleRetry}
              disabled={retrying}
            >
              <i className="bi bi-arrow-clockwise"></i>
              <span>{retrying ? 'Retrying...' : 'Retry OCR Extraction'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Segmented Tab Bar + Contextual Actions */}
      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <div className="nav-pills-enterprise">
          <button className={`nav-link ${activeTab === 'fields' ? 'active' : ''}`} onClick={() => setActiveTab('fields')}>
            <i className="bi bi-card-checklist me-1"></i> Standardized Fields
          </button>
          <button className={`nav-link ${activeTab === 'text' ? 'active' : ''}`} onClick={() => setActiveTab('text')}>
            <i className="bi bi-file-earmark-text me-1"></i> Extracted Text
          </button>
          <button className={`nav-link ${activeTab === 'pages' ? 'active' : ''}`} onClick={() => setActiveTab('pages')}>
            <i className="bi bi-bounding-box me-1"></i> Word Blocks ({ocrResult?.totalPages || 0})
          </button>
          <button className={`nav-link ${activeTab === 'json' ? 'active' : ''}`} onClick={() => setActiveTab('json')}>
            <i className="bi bi-braces me-1"></i> JSON
          </button>
          <button className={`nav-link ${activeTab === 'audit' ? 'active' : ''}`} onClick={() => setActiveTab('audit')}>
            <i className="bi bi-activity me-1"></i> Audit Logs ({auditLogs.length})
          </button>
        </div>

        {activeTab === 'fields' && (
          <div className="d-flex gap-2">
            {isEditing ? (
              <>
                <button
                  className="btn btn-sm btn-outline-secondary bg-white"
                  onClick={() => {
                    setIsEditing(false);
                    if (ocrResult?.extractedFields) setEditForm(ocrResult.extractedFields);
                  }}
                  disabled={savingFields}
                >
                  Cancel
                </button>
                <button
                  className="btn btn-sm btn-success fw-semibold px-3"
                  onClick={handleSaveFields}
                  disabled={savingFields}
                >
                  {savingFields ? 'Saving...' : 'Save Changes'}
                </button>
              </>
            ) : (
              <button className="btn btn-sm btn-outline-primary bg-white fw-semibold" onClick={() => setIsEditing(true)}>
                <i className="bi bi-pencil me-1"></i> Edit Fields
              </button>
            )}
            <button
              className="btn btn-sm btn-outline-secondary bg-white"
              onClick={() => handleCopy(JSON.stringify(ocrResult?.extractedFields || {}, null, 2))}
            >
              <i className={`bi bi-${copied ? 'check-lg text-success' : 'clipboard'} me-1`}></i>
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: Standardized Fields */}
      {activeTab === 'fields' && (
        <div className="card-enterprise p-3">
          <div className="row g-3">
            {[
              { key: 'id', label: 'Document ID (id)', mono: true, col: 'col-lg-3 col-md-6' },
              { key: 'name', label: 'Full Name (name)', mono: false, col: 'col-lg-3 col-md-6' },
              { key: 'firstName', label: 'First Name (firstName)', mono: false, col: 'col-lg-3 col-md-6' },
              { key: 'lastName', label: 'Last Name (lastName)', mono: false, col: 'col-lg-3 col-md-6' },
              { key: 'fatherName', label: 'Father / Care Of (fatherName)', mono: false, col: 'col-lg-3 col-md-6' },
              { key: 'dob', label: 'DOB / Date (dob)', mono: true, col: 'col-lg-3 col-md-6' },
              { key: 'gender', label: 'Gender (gender)', mono: false, col: 'col-lg-2 col-md-4' },
              { key: 'issueDate', label: 'Issue Date (issueDate)', mono: true, col: 'col-lg-2 col-md-4' },
              { key: 'expiryDate', label: 'Expiry Date (expiryDate)', mono: true, col: 'col-lg-2 col-md-4' },
            ].map((item) => {
              const val = (editForm as any)[item.key];
              return (
                <div className={item.col} key={item.key}>
                  <div className="entity-field-card h-100">
                    <div className="entity-field-label">
                      <span>{item.label}</span>
                      {val && !isEditing && (
                        <button className="btn-copy-subtle" onClick={() => handleCopy(String(val))} title="Copy">
                          <i className="bi bi-clipboard"></i>
                        </button>
                      )}
                    </div>
                    {isEditing ? (
                      <input
                        type="text"
                        className={`form-control form-control-sm ${item.mono ? 'font-monospace' : ''}`}
                        value={val || ''}
                        onChange={(e) => setEditForm({ ...editForm, [item.key]: e.target.value })}
                      />
                    ) : (
                      <div className={`entity-field-value ${item.mono ? 'font-monospace' : ''} ${!val ? 'empty' : ''}`}>
                        {val || '-'}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Full Address */}
            <div className="col-12">
              <div className="entity-field-card">
                <div className="entity-field-label">
                  <span>Address (address)</span>
                </div>
                {isEditing ? (
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={editForm.address || ''}
                    onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                  />
                ) : (
                  <div className={`entity-field-value ${!editForm.address ? 'empty' : ''}`}>
                    {editForm.address || '-'}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Extra Document Attributes */}
          {editForm.extraFields && Object.keys(editForm.extraFields).length > 0 && (
            <div className="mt-3 pt-3 border-top">
              <div className="small fw-bold text-uppercase text-muted mb-2" style={{ fontSize: '0.7rem' }}>
                Additional Attributes (extraFields)
              </div>
              <div className="row g-2">
                {Object.entries(editForm.extraFields).map(([k, v]) => (
                  <div className="col-lg-3 col-md-4 col-sm-6" key={k}>
                    <div className="p-2 px-3 rounded-2 border bg-light">
                      <div className="text-muted font-monospace" style={{ fontSize: '0.68rem' }}>{k}</div>
                      <div className="fw-bold font-monospace text-slate-900" style={{ fontSize: '0.88rem' }}>{String(v)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Extracted Text */}
      {activeTab === 'text' && (
        <div className="card-enterprise p-3">
          <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
            <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>
              Extracted Text ({ocrResult?.fullText.length || 0} chars)
            </span>
            <div className="d-flex gap-2">
              <input
                type="text"
                className="form-control form-control-sm"
                style={{ width: '220px' }}
                placeholder="Highlight text..."
                value={textSearch}
                onChange={(e) => setTextSearch(e.target.value)}
              />
              <button className="btn btn-sm btn-outline-secondary" onClick={() => handleCopy(ocrResult?.fullText || '')}>
                <i className="bi bi-clipboard me-1"></i> Copy
              </button>
            </div>
          </div>
          <div className="text-viewer-box" style={{ maxHeight: '460px' }}>
            {highlightedText || <span className="text-muted">No text available.</span>}
          </div>
        </div>
      )}

      {/* TAB 3: Word Blocks */}
      {activeTab === 'pages' && (
        <div className="card-enterprise p-3">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>
              Page {selectedPage?.pageNumber || 1} — {selectedPage?.blocks?.length || 0} Word Bounding Boxes
            </span>
            {ocrResult && ocrResult.totalPages > 1 && (
              <div className="btn-group btn-group-sm">
                {ocrResult.pages.map((p) => (
                  <button
                    key={p.pageNumber}
                    className={`btn ${selectedPageNum === p.pageNumber ? 'btn-primary' : 'btn-outline-secondary'}`}
                    onClick={() => setSelectedPageNum(p.pageNumber)}
                  >
                    P{p.pageNumber}
                  </button>
                ))}
              </div>
            )}
          </div>

          {selectedPage?.blocks && selectedPage.blocks.length > 0 ? (
            <div className="d-flex flex-wrap gap-2 p-3 rounded-2 border bg-light">
              {selectedPage.blocks.map((b, idx) => (
                <span
                  key={idx}
                  className={`badge font-monospace border ${
                    b.confidence < 70 ? 'bg-warning-subtle text-warning-emphasis border-warning' : 'bg-white text-dark'
                  }`}
                  style={{ fontSize: '0.76rem', padding: '4px 8px' }}
                  title={`x:${b.x}, y:${b.y}, w:${b.width}, h:${b.height} | Conf: ${b.confidence}%`}
                >
                  {b.text} <span className="text-muted opacity-75">({b.confidence.toFixed(0)}%)</span>
                </span>
              ))}
            </div>
          ) : (
            <div className="text-viewer-box">{selectedPage?.text || 'No block coordinates'}</div>
          )}
        </div>
      )}

      {/* TAB 4: JSON */}
      {activeTab === 'json' && (
        <div className="card-enterprise p-3">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>
              OCR JSON Payload
            </span>
            <button
              className="btn btn-sm btn-outline-secondary"
              onClick={() => handleCopy(JSON.stringify(ocrResult, null, 2))}
            >
              <i className="bi bi-clipboard me-1"></i> Copy JSON
            </button>
          </div>
          <pre className="code-box-enterprise mb-0" style={{ maxHeight: '480px' }}>
            {JSON.stringify(ocrResult, null, 2)}
          </pre>
        </div>
      )}

      {/* TAB 5: Document Audit Trail */}
      {activeTab === 'audit' && (
        <div className="card-enterprise overflow-hidden">
          <div className="table-responsive">
            <table className="table-enterprise">
              <thead>
                <tr>
                  <th>Log #</th>
                  <th>Timestamp</th>
                  <th>Event</th>
                  <th>Channel</th>
                  <th>Status</th>
                  <th>Details</th>
                  <th>Client IP</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="font-monospace text-muted">#{l.id}</td>
                    <td className="font-monospace text-muted text-nowrap" style={{ fontSize: '0.75rem' }}>
                      {new Date(l.createdAt).toLocaleString()}
                    </td>
                    <td><code className="text-primary fw-bold">{l.action}</code></td>
                    <td>
                      <span className={`badge ${l.source === 'FRONTEND' ? 'bg-success-subtle text-success' : 'bg-primary-subtle text-primary'}`}>
                        {l.source}
                      </span>
                    </td>
                    <td>
                      <span className="badge bg-light text-dark border">{l.status}</span>
                    </td>
                    <td>{l.details}</td>
                    <td className="font-monospace text-muted">{l.ipAddress}</td>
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
