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
      const logs = await api.getDocumentAuditLogs(docId);
      setAuditLogs(logs);
    } catch (err: any) {
      alert('Failed to save corrections: ' + (err.message || 'Unknown error'));
    } finally {
      setSavingFields(false);
    }
  };

  const getFileExtension = (filename: string): string => {
    const parts = filename.split('.');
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
      {/* Slim Top Navigation & Actions */}
      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <div className="d-flex align-items-center gap-2">
          <button
            className="btn btn-sm btn-light border d-flex align-items-center gap-1"
            onClick={() => navigate('/documents')}
          >
            <i className="bi bi-arrow-left"></i> Repository
          </button>
          <span className="text-muted">/</span>
          <span className="badge bg-dark font-monospace">#{document.id}</span>
          <span className="fw-bold text-slate-900 text-truncate" style={{ maxWidth: '300px' }}>
            {document.originalFileName}
          </span>
          <span className="badge bg-primary-subtle text-primary border border-primary-subtle">
            .{getFileExtension(document.originalFileName)}
          </span>
          <span className="badge bg-indigo-50 text-indigo-700 border" style={{ background: '#eef2ff', color: '#4338ca' }}>
            {DOCUMENT_TYPE_LABELS[document.documentType] || document.documentType}
          </span>
          <StatusBadge status={document.status} />
        </div>

        <div className="d-flex gap-1.5 flex-wrap">
          {document.status === 'COMPLETED' && (
            <>
              <button
                className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1"
                onClick={() => api.downloadResult(docId, 'txt', document.originalFileName)}
              >
                <i className="bi bi-filetype-txt"></i> TXT
              </button>
              <button
                className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1"
                onClick={() => api.downloadResult(docId, 'json', document.originalFileName)}
              >
                <i className="bi bi-filetype-json"></i> JSON
              </button>
            </>
          )}
          <button
            className="btn btn-sm btn-outline-warning d-flex align-items-center gap-1"
            onClick={handleRetry}
            disabled={retrying}
          >
            <i className="bi bi-arrow-clockwise"></i> {retrying ? 'Running...' : 'Reprocess'}
          </button>
        </div>
      </div>

      {/* Slim 6-Column Metadata & Telemetry Bar */}
      <div className="row g-2 mb-3">
        <div className="col-xl-2 col-md-4 col-6">
          <div className="card-enterprise p-2.5 px-3">
            <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '0.66rem' }}>Format & MIME</div>
            <div className="fw-bold text-slate-900 mt-0.5" style={{ fontSize: '0.88rem' }}>
              .{getFileExtension(document.originalFileName)}{' '}
              <span className="text-muted font-monospace fw-normal" style={{ fontSize: '0.74rem' }}>
                ({document.fileType})
              </span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="card-enterprise p-2.5 px-3">
            <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '0.66rem' }}>File Size</div>
            <div className="fw-bold font-monospace text-slate-900 mt-0.5" style={{ fontSize: '0.88rem' }}>
              {formatFileSize(document.fileSize)}{' '}
              <span className="text-muted fw-normal" style={{ fontSize: '0.72rem' }}>
                ({(document.fileSize || 0).toLocaleString()} B)
              </span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="card-enterprise p-2.5 px-3">
            <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '0.66rem' }}>OCR Confidence</div>
            <div className="d-flex align-items-center gap-2 mt-0.5">
              <span className="fw-bolder text-slate-900" style={{ fontSize: '0.92rem' }}>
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
          <div className="card-enterprise p-2.5 px-3">
            <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '0.66rem' }}>Pages & Speed</div>
            <div className="fw-bold font-monospace text-slate-900 mt-0.5" style={{ fontSize: '0.88rem' }}>
              {ocrResult?.totalPages || 1} Page(s) • {ocrResult?.processingTimeMs || 0} ms
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="card-enterprise p-2.5 px-3">
            <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '0.66rem' }}>Extraction Runs</div>
            <div className="fw-bold font-monospace text-primary mt-0.5" style={{ fontSize: '0.88rem' }}>
              {document.extractionCount || 1}x Executed
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="card-enterprise p-2.5 px-3">
            <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '0.66rem' }}>Access Hits</div>
            <div className="fw-bold font-monospace text-slate-900 mt-0.5" style={{ fontSize: '0.84rem' }}>
              <span className="text-primary">{document.apiAccessCount} API</span> /{' '}
              <span className="text-success">{document.frontendAccessCount} Web</span>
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
          <div className="d-flex gap-1.5">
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
                  className="btn btn-sm btn-success fw-semibold px-3"
                  onClick={handleSaveFields}
                  disabled={savingFields}
                >
                  {savingFields ? 'Saving...' : 'Save Changes'}
                </button>
              </>
            ) : (
              <button className="btn btn-sm btn-outline-primary fw-semibold" onClick={() => setIsEditing(true)}>
                <i className="bi bi-pencil me-1"></i> Edit Fields
              </button>
            )}
            <button
              className="btn btn-sm btn-outline-secondary"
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
          <div className="row g-2.5">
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
                  <div className="entity-field-card p-2.5 px-3 h-100">
                    <div className="entity-field-label" style={{ fontSize: '0.68rem' }}>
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
                      <div className={`entity-field-value ${item.mono ? 'font-monospace' : ''} ${!val ? 'empty' : ''}`} style={{ fontSize: '0.95rem' }}>
                        {val || '-'}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Full Address */}
            <div className="col-12">
              <div className="entity-field-card p-2.5 px-3">
                <div className="entity-field-label" style={{ fontSize: '0.68rem' }}>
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
                  <div className={`entity-field-value ${!editForm.address ? 'empty' : ''}`} style={{ fontSize: '0.92rem' }}>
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
            <div className="d-flex flex-wrap gap-1.5 p-2.5 rounded-2 border bg-light">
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
            <table className="table-enterprise" style={{ fontSize: '0.82rem' }}>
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
