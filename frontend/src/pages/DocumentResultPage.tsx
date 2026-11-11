import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import type { DocumentItem, OcrResult, AuditLog, ExtractedFields } from '../types';
import { DOCUMENT_TYPE_LABELS } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { ConfidenceBar } from '../components/ConfidenceBar';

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
    extraFields: {}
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

  // Polling if document is queued or processing
  useEffect(() => {
    if (!document || (document.status !== 'QUEUED' && document.status !== 'PROCESSING')) return;
    const interval = setInterval(() => {
      loadData();
    }, 2500);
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
      // Reload audit logs to reflect FIELD_CORRECTIONS_SAVED
      const logs = await api.getDocumentAuditLogs(docId);
      setAuditLogs(logs);
    } catch (err: any) {
      alert('Failed to save corrections: ' + (err.message || 'Unknown error'));
    } finally {
      setSavingFields(false);
    }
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

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-primary" role="status"></div>
        <p className="mt-3 text-muted fw-semibold">Loading document and OCR extraction records...</p>
      </div>
    );
  }

  if (error || !document) {
    return (
      <div className="container py-5">
        <div className="card-enterprise p-5 text-center">
          <i className="bi bi-exclamation-octagon text-danger fs-1 mb-3"></i>
          <h4 className="fw-bold">Unable to load document</h4>
          <p className="text-muted mb-4">{error || 'Document record not found in database.'}</p>
          <button className="btn btn-outline-secondary px-4 mx-auto" onClick={() => navigate('/documents')}>
            <i className="bi bi-arrow-left me-2"></i> Return to Document Repository
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container-fluid px-lg-5 px-3 py-4">
      {/* Top Header Bar */}
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
        <div className="d-flex align-items-center gap-2">
          <button
            className="btn btn-sm btn-outline-secondary border-0 d-flex align-items-center gap-1.5"
            onClick={() => navigate('/documents')}
            style={{ fontWeight: 600, color: '#475569' }}
          >
            <i className="bi bi-arrow-left"></i>
            <span>Back to Repository</span>
          </button>
          <span className="text-slate-300">/</span>
          <span className="text-muted small fw-semibold font-monospace">#{document.id}</span>
        </div>

        {/* Action Buttons */}
        <div className="d-flex gap-2 flex-wrap">
          {document.status === 'COMPLETED' && (
            <>
              <button
                className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5"
                onClick={() => api.downloadResult(docId, 'txt', document.originalFileName)}
              >
                <i className="bi bi-file-text"></i> Download TXT
              </button>
              <button
                className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5"
                onClick={() => api.downloadResult(docId, 'json', document.originalFileName)}
              >
                <i className="bi bi-braces"></i> Download JSON
              </button>
            </>
          )}

          <button
            className="btn btn-sm btn-outline-warning d-flex align-items-center gap-1.5"
            onClick={handleRetry}
            disabled={retrying}
          >
            <i className={`bi bi-arrow-clockwise ${retrying ? 'spin' : ''}`}></i>
            {retrying ? 'Reprocessing...' : 'Reprocess'}
          </button>
        </div>
      </div>

      {/* Main Document Summary Card */}
      <div className="card-enterprise p-4 mb-4">
        <div className="row align-items-center g-3">
          <div className="col-lg-7">
            <div className="d-flex align-items-center gap-2.5 mb-2 flex-wrap">
              <span
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '10px',
                  background: '#eff6ff',
                  color: '#2563eb',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.25rem'
                }}
              >
                <i className="bi bi-file-earmark-check-fill"></i>
              </span>

              <h3 className="fw-bolder mb-0 text-slate-900 text-truncate" title={document.originalFileName} style={{ maxWidth: '480px' }}>
                {document.originalFileName}
              </h3>

              <span
                className="badge px-3 py-2"
                style={{
                  background: 'linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%)',
                  color: '#ffffff',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  borderRadius: '8px'
                }}
              >
                <i className="bi bi-tag-fill me-1"></i>
                {DOCUMENT_TYPE_LABELS[document.documentType] || document.documentType}
              </span>

              <StatusBadge status={document.status} />
            </div>

            <div className="text-muted small d-flex flex-wrap gap-4 mt-2">
              <span><strong className="text-slate-700">MIME:</strong> {document.fileType}</span>
              <span><strong className="text-slate-700">Size:</strong> {(document.fileSize / 1024).toFixed(1)} KB</span>
              <span><strong className="text-slate-700">Language:</strong> {document.language.toUpperCase()}</span>
              <span><strong className="text-slate-700">Extractions:</strong> {document.extractionCount}x</span>
              <span>
                <strong className="text-slate-700">Telemetry:</strong>{' '}
                <span className="badge bg-light text-dark border">{document.apiAccessCount} API</span>{' '}
                <span className="badge bg-light text-dark border">{document.frontendAccessCount} Web</span>
              </span>
            </div>
          </div>

          {/* Quick Metrics Tiles */}
          <div className="col-lg-5">
            {ocrResult && (
              <div className="row g-2">
                <div className="col-6">
                  <div className="p-3 rounded-3 border bg-light">
                    <div className="small text-muted mb-1 fw-semibold">Overall Confidence</div>
                    <div className="d-flex align-items-baseline gap-2 mb-1">
                      <span className="fs-4 fw-bolder text-slate-900">{ocrResult.averageConfidence.toFixed(1)}%</span>
                      <span className={`badge ${ocrResult.averageConfidence >= 80 ? 'bg-success' : 'bg-warning text-dark'} small`}>
                        {ocrResult.averageConfidence >= 80 ? 'High Fidelity' : 'Review Needed'}
                      </span>
                    </div>
                    <ConfidenceBar confidence={ocrResult.averageConfidence} />
                  </div>
                </div>

                <div className="col-6">
                  <div className="p-3 rounded-3 border bg-light h-100 d-flex flex-column justify-content-between">
                    <div>
                      <div className="small text-muted mb-1 fw-semibold">Processing Duration</div>
                      <div className="fs-4 fw-bolder text-slate-900">{ocrResult.processingTimeMs} ms</div>
                    </div>
                    <div className="small text-muted">
                      Total Pages: <strong>{ocrResult.totalPages}</strong>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Quality Notice / Verification Checklist Banner */}
        {ocrResult && (ocrResult.requiresReview || (ocrResult.warnings && ocrResult.warnings.length > 0)) && (
          <div
            className="mt-4 p-3.5 rounded-3 d-flex align-items-start gap-3"
            style={{ background: '#fffbeb', border: '1px solid #fde68a' }}
          >
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: '#fef3c7',
                color: '#d97706',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.25rem',
                flexShrink: 0
              }}
            >
              <i className="bi bi-shield-exclamation"></i>
            </div>
            <div className="flex-grow-1">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                <strong className="text-amber-900" style={{ color: '#92400e' }}>
                  Verification Checklist & Quality Advisories
                </strong>
                <button
                  className="btn btn-sm btn-outline-warning py-1 px-2.5 fw-semibold"
                  onClick={() => {
                    setActiveTab('fields');
                    setIsEditing(true);
                  }}
                  style={{ color: '#b45309', borderColor: '#f59e0b' }}
                >
                  <i className="bi bi-pencil-square me-1"></i> Review & Edit Fields
                </button>
              </div>
              <ul className="mb-0 small mt-1.5 ps-3" style={{ color: '#78350f' }}>
                {ocrResult.warnings.map((w, idx) => (
                  <li key={idx} className="mt-0.5">{w}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Saved Success Toast Notification */}
        {savedSuccess && (
          <div className="alert alert-success mt-3 mb-0 d-flex align-items-center gap-2">
            <i className="bi bi-check-circle-fill fs-5"></i>
            <div>
              <strong>Changes Saved Successfully!</strong> Extracted standardized fields were updated in MySQL and logged in the audit trail.
            </div>
          </div>
        )}
      </div>

      {/* Segmented Modern Tab Bar */}
      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <div className="nav-pills-enterprise">
          <button
            className={`nav-link ${activeTab === 'fields' ? 'active' : ''}`}
            onClick={() => setActiveTab('fields')}
          >
            <i className="bi bi-card-checklist me-1.5"></i> Standardized Fields
          </button>
          <button
            className={`nav-link ${activeTab === 'text' ? 'active' : ''}`}
            onClick={() => setActiveTab('text')}
          >
            <i className="bi bi-file-earmark-text me-1.5"></i> Extracted Text
          </button>
          <button
            className={`nav-link ${activeTab === 'pages' ? 'active' : ''}`}
            onClick={() => setActiveTab('pages')}
          >
            <i className="bi bi-bounding-box-circles me-1.5"></i> Page & Word Blocks ({ocrResult?.totalPages || 0})
          </button>
          <button
            className={`nav-link ${activeTab === 'json' ? 'active' : ''}`}
            onClick={() => setActiveTab('json')}
          >
            <i className="bi bi-code-slash me-1.5"></i> JSON Response
          </button>
          <button
            className={`nav-link ${activeTab === 'audit' ? 'active' : ''}`}
            onClick={() => setActiveTab('audit')}
          >
            <i className="bi bi-clock-history me-1.5"></i> Telemetry & Audit ({auditLogs.length})
          </button>
        </div>

        {activeTab === 'fields' && (
          <div className="d-flex gap-2">
            {isEditing ? (
              <>
                <button
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => {
                    setIsEditing(false);
                    if (ocrResult?.extractedFields) setEditForm(ocrResult.extractedFields);
                  }}
                  disabled={savingFields}
                >
                  Cancel
                </button>
                <button
                  className="btn btn-sm btn-success fw-semibold d-flex align-items-center gap-1.5 px-3"
                  onClick={handleSaveFields}
                  disabled={savingFields}
                >
                  {savingFields ? (
                    <>
                      <span className="spinner-border spinner-border-sm" role="status"></span>
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <i className="bi bi-check2-circle"></i>
                      <span>Save Corrections</span>
                    </>
                  )}
                </button>
              </>
            ) : (
              <button
                className="btn btn-sm btn-outline-primary fw-semibold d-flex align-items-center gap-1.5"
                onClick={() => setIsEditing(true)}
              >
                <i className="bi bi-pencil"></i> Edit & Correct
              </button>
            )}

            <button
              className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5"
              onClick={() => handleCopy(JSON.stringify(ocrResult?.extractedFields || {}, null, 2))}
              disabled={!ocrResult?.extractedFields}
            >
              <i className={`bi bi-${copied ? 'check-lg text-success' : 'clipboard'}`}></i>
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
          </div>
        )}
      </div>

      {/* Tab Panels */}
      <div className="tab-content">
        {/* TAB 1: Standardized Entity Cards */}
        {activeTab === 'fields' && (
          <div className="card-enterprise p-4">
            <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
              <div>
                <h5 className="fw-bold mb-1 text-slate-900">
                  <i className="bi bi-person-vcard text-primary me-2"></i>
                  Standardized Identity & Document Attributes
                </h5>
                <p className="text-muted small mb-0">
                  All document types are unified into identical, consistent keys for reliable downstream database & API integrations.
                </p>
              </div>

              {isEditing && (
                <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle px-3 py-2">
                  <i className="bi bi-pencil-fill me-1"></i> Edit Mode Active — Modify any field and click Save Corrections
                </span>
              )}
            </div>

            {/* Standard Key-Value Card Grid */}
            <div className="row g-3 mb-4">
              {/* Primary Document ID */}
              <div className="col-lg-4 col-md-6">
                <div className="entity-field-card h-100">
                  <div className="entity-field-label">
                    <span><i className="bi bi-hash me-1 text-primary"></i> Primary Document ID (id)</span>
                    {editForm.id && !isEditing && (
                      <button className="btn-copy-subtle" onClick={() => handleCopy(editForm.id!)} title="Copy ID">
                        <i className="bi bi-clipboard"></i>
                      </button>
                    )}
                  </div>
                  {isEditing ? (
                    <input
                      type="text"
                      className="form-control form-control-sm font-monospace fw-bold"
                      value={editForm.id || ''}
                      onChange={(e) => setEditForm({ ...editForm, id: e.target.value })}
                      placeholder="e.g. 1234 5678 9012"
                    />
                  ) : (
                    <div className={`entity-field-value font-monospace ${!editForm.id ? 'empty' : ''}`}>
                      {editForm.id || 'Not detected'}
                    </div>
                  )}
                </div>
              </div>

              {/* Full Name */}
              <div className="col-lg-4 col-md-6">
                <div className="entity-field-card h-100">
                  <div className="entity-field-label">
                    <span><i className="bi bi-person-fill me-1 text-indigo-600"></i> Full Name (name)</span>
                    {editForm.name && !isEditing && (
                      <button className="btn-copy-subtle" onClick={() => handleCopy(editForm.name!)} title="Copy Name">
                        <i className="bi bi-clipboard"></i>
                      </button>
                    )}
                  </div>
                  {isEditing ? (
                    <input
                      type="text"
                      className="form-control form-control-sm fw-bold"
                      value={editForm.name || ''}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      placeholder="e.g. Rajesh Kannas"
                    />
                  ) : (
                    <div className={`entity-field-value ${!editForm.name ? 'empty' : ''}`}>
                      {editForm.name || 'Not detected'}
                    </div>
                  )}
                </div>
              </div>

              {/* Father Name / Care of */}
              <div className="col-lg-4 col-md-6">
                <div className="entity-field-card h-100">
                  <div className="entity-field-label">
                    <span><i className="bi bi-people-fill me-1 text-secondary"></i> Father / Care Of (fatherName)</span>
                  </div>
                  {isEditing ? (
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={editForm.fatherName || ''}
                      onChange={(e) => setEditForm({ ...editForm, fatherName: e.target.value })}
                      placeholder="e.g. Kannas Muthu"
                    />
                  ) : (
                    <div className={`entity-field-value ${!editForm.fatherName ? 'empty' : ''}`}>
                      {editForm.fatherName || 'Not detected'}
                    </div>
                  )}
                </div>
              </div>

              {/* First Name */}
              <div className="col-lg-3 col-md-6">
                <div className="entity-field-card h-100">
                  <div className="entity-field-label">
                    <span><i className="bi bi-person me-1"></i> First Name (firstName)</span>
                  </div>
                  {isEditing ? (
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={editForm.firstName || ''}
                      onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                    />
                  ) : (
                    <div className={`entity-field-value ${!editForm.firstName ? 'empty' : ''}`}>
                      {editForm.firstName || '-'}
                    </div>
                  )}
                </div>
              </div>

              {/* Last Name */}
              <div className="col-lg-3 col-md-6">
                <div className="entity-field-card h-100">
                  <div className="entity-field-label">
                    <span><i className="bi bi-person me-1"></i> Last Name (lastName)</span>
                  </div>
                  {isEditing ? (
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={editForm.lastName || ''}
                      onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                    />
                  ) : (
                    <div className={`entity-field-value ${!editForm.lastName ? 'empty' : ''}`}>
                      {editForm.lastName || '-'}
                    </div>
                  )}
                </div>
              </div>

              {/* Date of Birth / Reg Date */}
              <div className="col-lg-3 col-md-6">
                <div className="entity-field-card h-100">
                  <div className="entity-field-label">
                    <span><i className="bi bi-calendar-event me-1 text-info"></i> DOB / Date (dob)</span>
                  </div>
                  {isEditing ? (
                    <input
                      type="text"
                      className="form-control form-control-sm font-monospace"
                      value={editForm.dob || ''}
                      onChange={(e) => setEditForm({ ...editForm, dob: e.target.value })}
                      placeholder="DD/MM/YYYY"
                    />
                  ) : (
                    <div className={`entity-field-value font-monospace ${!editForm.dob ? 'empty' : ''}`}>
                      {editForm.dob || '-'}
                    </div>
                  )}
                </div>
              </div>

              {/* Gender */}
              <div className="col-lg-3 col-md-6">
                <div className="entity-field-card h-100">
                  <div className="entity-field-label">
                    <span><i className="bi bi-gender-ambiguous me-1"></i> Gender (gender)</span>
                  </div>
                  {isEditing ? (
                    <select
                      className="form-select form-select-sm"
                      value={editForm.gender || ''}
                      onChange={(e) => setEditForm({ ...editForm, gender: e.target.value })}
                    >
                      <option value="">- Select -</option>
                      <option value="MALE">MALE</option>
                      <option value="FEMALE">FEMALE</option>
                      <option value="TRANSGENDER">TRANSGENDER</option>
                      <option value="M">M</option>
                      <option value="F">F</option>
                    </select>
                  ) : (
                    <div className={`entity-field-value ${!editForm.gender ? 'empty' : ''}`}>
                      {editForm.gender || '-'}
                    </div>
                  )}
                </div>
              </div>

              {/* Issue Date */}
              <div className="col-lg-3 col-md-6">
                <div className="entity-field-card h-100">
                  <div className="entity-field-label">
                    <span><i className="bi bi-calendar-check me-1"></i> Issue Date (issueDate)</span>
                  </div>
                  {isEditing ? (
                    <input
                      type="text"
                      className="form-control form-control-sm font-monospace"
                      value={editForm.issueDate || ''}
                      onChange={(e) => setEditForm({ ...editForm, issueDate: e.target.value })}
                    />
                  ) : (
                    <div className={`entity-field-value font-monospace ${!editForm.issueDate ? 'empty' : ''}`}>
                      {editForm.issueDate || '-'}
                    </div>
                  )}
                </div>
              </div>

              {/* Expiry Date */}
              <div className="col-lg-3 col-md-6">
                <div className="entity-field-card h-100">
                  <div className="entity-field-label">
                    <span><i className="bi bi-calendar-x me-1"></i> Expiry Date (expiryDate)</span>
                  </div>
                  {isEditing ? (
                    <input
                      type="text"
                      className="form-control form-control-sm font-monospace"
                      value={editForm.expiryDate || ''}
                      onChange={(e) => setEditForm({ ...editForm, expiryDate: e.target.value })}
                    />
                  ) : (
                    <div className={`entity-field-value font-monospace ${!editForm.expiryDate ? 'empty' : ''}`}>
                      {editForm.expiryDate || '-'}
                    </div>
                  )}
                </div>
              </div>

              {/* Address (Full Width) */}
              <div className="col-lg-6 col-12">
                <div className="entity-field-card h-100">
                  <div className="entity-field-label">
                    <span><i className="bi bi-geo-alt-fill me-1 text-danger"></i> Complete Address (address)</span>
                  </div>
                  {isEditing ? (
                    <textarea
                      className="form-control form-control-sm"
                      rows={2}
                      value={editForm.address || ''}
                      onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                      placeholder="e.g. No 42 Gandhi Road, Anna Nagar West..."
                    />
                  ) : (
                    <div className={`entity-field-value ${!editForm.address ? 'empty' : ''}`} style={{ fontSize: '0.95rem' }}>
                      {editForm.address || 'Not detected'}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Document Specific Attributes (extraFields) */}
            {editForm.extraFields && Object.keys(editForm.extraFields).length > 0 && (
              <div className="p-3.5 rounded-3 border bg-light">
                <h6 className="fw-bold mb-3 text-slate-900 d-flex align-items-center gap-2">
                  <i className="bi bi-sliders text-primary"></i>
                  Document-Specific Attributes (<code>extraFields</code>)
                </h6>
                <div className="row g-2">
                  {Object.entries(editForm.extraFields).map(([key, val]) => (
                    <div className="col-md-4 col-sm-6" key={key}>
                      <div className="bg-white p-2.5 rounded-2 border">
                        <div className="small text-muted font-monospace text-uppercase" style={{ fontSize: '0.72rem' }}>
                          {key}
                        </div>
                        <div className="fw-semibold text-slate-900 font-monospace text-truncate" title={String(val)}>
                          {String(val)}
                        </div>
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
          <div className="card-enterprise p-4">
            <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
              <div>
                <h5 className="fw-bold mb-0 text-slate-900">Extracted Plain Text</h5>
                <small className="text-muted">
                  Full text stream extracted across all pages ({ocrResult?.fullText.length || 0} characters)
                </small>
              </div>

              <div className="d-flex align-items-center gap-2">
                <div className="input-group input-group-sm" style={{ width: '240px' }}>
                  <span className="input-group-text bg-white"><i className="bi bi-search"></i></span>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Search within text..."
                    value={textSearch}
                    onChange={(e) => setTextSearch(e.target.value)}
                  />
                  {textSearch && (
                    <button className="btn btn-outline-secondary" onClick={() => setTextSearch('')}>
                      <i className="bi bi-x"></i>
                    </button>
                  )}
                </div>

                <button
                  className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5"
                  onClick={() => handleCopy(ocrResult?.fullText || '')}
                >
                  <i className={`bi bi-${copied ? 'check-lg text-success' : 'clipboard'}`}></i>
                  {copied ? 'Copied' : 'Copy All'}
                </button>
              </div>
            </div>

            <div className="text-viewer-box">
              {highlightedText || <span className="text-muted fst-italic">No text extracted.</span>}
            </div>
          </div>
        )}

        {/* TAB 3: Page by Page OCR Blocks */}
        {activeTab === 'pages' && (
          <div className="card-enterprise p-4">
            <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
              <div>
                <h5 className="fw-bold mb-0 text-slate-900">Page-by-Page OCR & Word Coordinates</h5>
                <small className="text-muted">Word bounding boxes (x, y, w, h) and confidence scores</small>
              </div>

              {ocrResult && ocrResult.totalPages > 1 && (
                <div className="btn-group btn-group-sm">
                  {ocrResult.pages.map((p) => (
                    <button
                      key={p.pageNumber}
                      className={`btn ${selectedPageNum === p.pageNumber ? 'btn-primary' : 'btn-outline-secondary'}`}
                      onClick={() => setSelectedPageNum(p.pageNumber)}
                    >
                      Page {p.pageNumber}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {selectedPage ? (
              <div>
                <div className="d-flex align-items-center justify-content-between p-3 rounded-3 bg-light border mb-3">
                  <div>
                    <strong>Page {selectedPage.pageNumber} of {ocrResult?.totalPages}</strong>
                    <div className="small text-muted">{selectedPage.blocks.length} recognized word bounding boxes</div>
                  </div>
                  <div className="text-end">
                    <span className="badge bg-success fs-6">{selectedPage.confidence.toFixed(1)}% Avg Confidence</span>
                  </div>
                </div>

                {/* Word Blocks Cloud */}
                {selectedPage.blocks && selectedPage.blocks.length > 0 ? (
                  <div>
                    <h6 className="fw-bold mb-2 small text-uppercase text-muted">Word Bounding Tokens</h6>
                    <div className="d-flex flex-wrap gap-1.5 p-3 rounded-3 border bg-white" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                      {selectedPage.blocks.map((b, idx) => {
                        const isLowConf = b.confidence < 70;
                        return (
                          <span
                            key={idx}
                            className={`badge px-2 py-1.5 font-monospace border ${isLowConf ? 'bg-warning-subtle text-warning-emphasis border-warning' : 'bg-light text-dark'}`}
                            title={`Word: "${b.text}"\nConfidence: ${b.confidence}%\nBox: x=${b.x}, y=${b.y}, w=${b.width}, h=${b.height}`}
                            style={{ cursor: 'help' }}
                          >
                            {b.text} <small className="text-muted opacity-75">({b.confidence.toFixed(0)}%)</small>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="text-viewer-box">
                    {selectedPage.text}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-muted">No page blocks found.</p>
            )}
          </div>
        )}

        {/* TAB 4: JSON View */}
        {activeTab === 'json' && (
          <div className="card-enterprise p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div>
                <h5 className="fw-bold mb-0 text-slate-900">Normalized JSON Response</h5>
                <small className="text-muted">Standard REST API JSON payload for downstream services</small>
              </div>
              <button
                className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5"
                onClick={() => handleCopy(JSON.stringify(ocrResult, null, 2))}
              >
                <i className={`bi bi-${copied ? 'check-lg text-success' : 'clipboard'}`}></i>
                {copied ? 'Copied' : 'Copy JSON'}
              </button>
            </div>
            <pre className="code-box-enterprise mb-0">
              {JSON.stringify(ocrResult, null, 2)}
            </pre>
          </div>
        )}

        {/* TAB 5: Audit & Telemetry */}
        {activeTab === 'audit' && (
          <div className="card-enterprise p-4">
            <h5 className="fw-bold mb-1 text-slate-900">Document Audit Trail & Access Telemetry</h5>
            <p className="text-muted small mb-4">
              Chronological log of uploads, OCR worker executions, API accesses, and user reviews.
            </p>

            <div className="d-flex flex-column gap-2">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-3 rounded-3 border bg-light d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <div className="d-flex align-items-center gap-3">
                    <span
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '6px',
                        background: log.status === 'SUCCESS' ? '#dcfce7' : '#fee2e2',
                        color: log.status === 'SUCCESS' ? '#15803d' : '#b91c1c',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700
                      }}
                    >
                      <i className={`bi bi-${log.status === 'SUCCESS' ? 'check' : 'x'}`}></i>
                    </span>
                    <div>
                      <strong className="text-slate-900">{log.action}</strong>
                      <div className="text-muted small">{log.details}</div>
                    </div>
                  </div>

                  <div className="d-flex align-items-center gap-3">
                    <span className={`badge ${log.source === 'REST_API' ? 'bg-primary' : 'bg-info text-dark'}`}>
                      {log.source}
                    </span>
                    <span className="text-muted small font-monospace">
                      {log.createdAt ? new Date(log.createdAt).toLocaleString() : ''}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
