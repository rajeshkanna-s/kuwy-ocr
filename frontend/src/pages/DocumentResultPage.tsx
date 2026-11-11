import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import type { DocumentItem, OcrResult, AuditLog } from '../types';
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

  const loadData = async () => {
    if (isNaN(docId)) return;
    try {
      const doc = await api.getDocument(docId);
      setDocument(doc);

      if (doc.status === 'COMPLETED') {
        const res = await api.getOcrResult(docId);
        setOcrResult(res);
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

  const highlightedText = useMemo(() => {
    const raw = ocrResult?.fullText || '';
    if (!textSearch.trim()) return raw;

    // Highlight search matches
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
        <p className="mt-2 text-muted">Loading document and OCR details...</p>
      </div>
    );
  }

  if (error || !document) {
    return (
      <div className="container py-5">
        <div className="alert alert-danger card-custom p-4">
          <h5><i className="bi bi-exclamation-triangle-fill me-2"></i> Error loading document</h5>
          <p className="mb-3">{error || 'Document not found.'}</p>
          <button className="btn btn-outline-secondary" onClick={() => navigate('/documents')}>
            <i className="bi bi-arrow-left me-1"></i> Back to Documents
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-4">
      {/* Breadcrumb & Navigation */}
      <div className="d-flex justify-content-between align-items-center mb-3">
        <button className="btn btn-sm btn-outline-secondary" onClick={() => navigate('/documents')}>
          <i className="bi bi-arrow-left me-1"></i> Back to List
        </button>
        <div className="d-flex gap-2">
          {document.status === 'COMPLETED' && (
            <>
              <button
                className="btn btn-sm btn-outline-primary"
                onClick={() => api.downloadResult(docId, 'txt', document.originalFileName)}
              >
                <i className="bi bi-download me-1"></i> Download TXT
              </button>
              <button
                className="btn btn-sm btn-outline-primary"
                onClick={() => api.downloadResult(docId, 'json', document.originalFileName)}
              >
                <i className="bi bi-filetype-json me-1"></i> Download JSON
              </button>
            </>
          )}
          <button
            className="btn btn-sm btn-outline-warning"
            onClick={handleRetry}
            disabled={retrying}
          >
            <i className={`bi bi-arrow-clockwise me-1 ${retrying ? 'spin' : ''}`}></i>
            {retrying ? 'Retrying...' : 'Reprocess'}
          </button>
        </div>
      </div>

      {/* Header Info Card */}
      <div className="card card-custom p-4 mb-4">
        <div className="row align-items-center g-3">
          <div className="col-lg-8">
            <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
              <h3 className="fw-bold mb-0 text-truncate" title={document.originalFileName}>
                {document.originalFileName}
              </h3>
              <span className="badge bg-primary fs-6">
                <i className="bi bi-tag-fill me-1"></i>
                {DOCUMENT_TYPE_LABELS[document.documentType] || document.documentType}
              </span>
              <StatusBadge status={document.status} />
            </div>
            <div className="text-muted small d-flex flex-wrap gap-3">
              <span><strong>ID:</strong> #{document.id}</span>
              <span><strong>MIME:</strong> {document.fileType}</span>
              <span><strong>Size:</strong> {(document.fileSize / 1024).toFixed(1)} KB</span>
              <span><strong>Lang:</strong> {document.language}</span>
              <span><strong>Extractions:</strong> {document.extractionCount}x</span>
              <span>
                <strong>Hits:</strong> {document.apiAccessCount} API / {document.frontendAccessCount} Web
              </span>
            </div>
          </div>

          <div className="col-lg-4 text-lg-end">
            {ocrResult && (
              <div className="d-inline-block text-start bg-light p-3 rounded border">
                <div className="small text-muted mb-1">Overall OCR Confidence</div>
                <ConfidenceBar confidence={ocrResult.averageConfidence} />
                <div className="small text-muted mt-2 d-flex justify-content-between">
                  <span>Pages: <strong>{ocrResult.totalPages}</strong></span>
                  <span>Time: <strong>{ocrResult.processingTimeMs}ms</strong></span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Quality Review Alert if requiresReview or Warnings present */}
        {ocrResult && (ocrResult.requiresReview || (ocrResult.warnings && ocrResult.warnings.length > 0)) && (
          <div className="alert alert-warning mt-3 mb-0 d-flex align-items-start gap-2">
            <i className="bi bi-exclamation-triangle-fill fs-5 text-warning flex-shrink-0"></i>
            <div>
              <strong>Requires Review / Quality Notice:</strong>
              <ul className="mb-0 small mt-1 ps-3">
                {ocrResult.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Failed error message banner */}
        {document.status === 'FAILED' && (
          <div className="alert alert-danger mt-3 mb-0">
            <strong>Processing Error:</strong> {document.errorMessage || 'Unknown extraction failure'}
            <div className="mt-2">
              <button className="btn btn-sm btn-danger" onClick={handleRetry}>
                <i className="bi bi-arrow-clockwise me-1"></i> Retry Processing
              </button>
            </div>
          </div>
        )}

        {/* Processing Spinner */}
        {(document.status === 'PROCESSING' || document.status === 'QUEUED') && (
          <div className="alert alert-info mt-3 mb-0 d-flex align-items-center gap-3">
            <div className="spinner-border text-primary" role="status"></div>
            <div>
              <strong>Document is {document.status.toLowerCase()}...</strong>
              <div className="small text-muted">
                Extracting text and running OCR pipeline. This page will update automatically.
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <ul className="nav nav-tabs mb-3" id="resultTabs" role="tablist">
        <li className="nav-item">
          <button
            className={`nav-link ${activeTab === 'fields' ? 'active fw-bold' : ''}`}
            onClick={() => setActiveTab('fields')}
          >
            <i className="bi bi-card-checklist me-1"></i> Standardized Fields
          </button>
        </li>
        <li className="nav-item">
          <button
            className={`nav-link ${activeTab === 'text' ? 'active fw-bold' : ''}`}
            onClick={() => setActiveTab('text')}
          >
            <i className="bi bi-file-text me-1"></i> Extracted Text
          </button>
        </li>
        <li className="nav-item">
          <button
            className={`nav-link ${activeTab === 'pages' ? 'active fw-bold' : ''}`}
            onClick={() => setActiveTab('pages')}
          >
            <i className="bi bi-layers me-1"></i> Page by Page ({ocrResult?.totalPages || 0})
          </button>
        </li>
        <li className="nav-item">
          <button
            className={`nav-link ${activeTab === 'json' ? 'active fw-bold' : ''}`}
            onClick={() => setActiveTab('json')}
          >
            <i className="bi bi-braces me-1"></i> JSON Response
          </button>
        </li>
        <li className="nav-item">
          <button
            className={`nav-link ${activeTab === 'audit' ? 'active fw-bold' : ''}`}
            onClick={() => setActiveTab('audit')}
          >
            <i className="bi bi-clock-history me-1"></i> Audit & Usage ({auditLogs.length})
          </button>
        </li>
      </ul>

      {/* Tab Content */}
      <div className="tab-content">
        {/* Tab 0: Standardized Extracted Fields */}
        {activeTab === 'fields' && (
          <div className="card card-custom p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div>
                <h5 className="fw-bold mb-1">
                  <i className="bi bi-file-earmark-person text-primary me-2"></i>
                  Unified Document Entity Extraction
                </h5>
                <p className="text-muted small mb-0">
                  Standardized key names across all document types (<code>id</code>, <code>name</code>, <code>firstName</code>, <code>lastName</code>, <code>fatherName</code>, <code>dob</code>, <code>gender</code>, <code>address</code>).
                </p>
              </div>
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={() => handleCopy(JSON.stringify(ocrResult?.extractedFields || {}, null, 2))}
                disabled={!ocrResult?.extractedFields}
              >
                <i className={`bi bi-${copied ? 'check-lg text-success' : 'clipboard'} me-1`}></i>
                {copied ? 'Copied Fields!' : 'Copy Fields JSON'}
              </button>
            </div>

            {ocrResult?.extractedFields ? (
              <div>
                <div className="table-responsive border rounded mb-4">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th style={{ width: '220px' }}>Unified Key</th>
                        <th>Extracted Value</th>
                        <th style={{ width: '150px' }}>Field Type</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="font-monospace fw-semibold text-primary">id</td>
                        <td>
                          {ocrResult.extractedFields.id ? (
                            <span className="fw-bold fs-6 font-monospace">{ocrResult.extractedFields.id}</span>
                          ) : (
                            <span className="text-muted fst-italic">Not detected</span>
                          )}
                        </td>
                        <td><span className="badge bg-light text-dark border">Identifier / Number</span></td>
                      </tr>
                      <tr>
                        <td className="font-monospace fw-semibold text-primary">name</td>
                        <td>
                          {ocrResult.extractedFields.name ? (
                            <span className="fw-semibold">{ocrResult.extractedFields.name}</span>
                          ) : (
                            <span className="text-muted fst-italic">Not detected</span>
                          )}
                        </td>
                        <td><span className="badge bg-light text-dark border">Full Name</span></td>
                      </tr>
                      <tr>
                        <td className="font-monospace fw-semibold text-primary">firstName</td>
                        <td>{ocrResult.extractedFields.firstName || <span className="text-muted fst-italic">-</span>}</td>
                        <td><span className="badge bg-light text-dark border">First Name</span></td>
                      </tr>
                      <tr>
                        <td className="font-monospace fw-semibold text-primary">lastName</td>
                        <td>{ocrResult.extractedFields.lastName || <span className="text-muted fst-italic">-</span>}</td>
                        <td><span className="badge bg-light text-dark border">Last Name</span></td>
                      </tr>
                      <tr>
                        <td className="font-monospace fw-semibold text-primary">fatherName</td>
                        <td>{ocrResult.extractedFields.fatherName || <span className="text-muted fst-italic">-</span>}</td>
                        <td><span className="badge bg-light text-dark border">Father / Care Of</span></td>
                      </tr>
                      <tr>
                        <td className="font-monospace fw-semibold text-primary">dob</td>
                        <td>
                          {ocrResult.extractedFields.dob ? (
                            <span className="badge bg-info-subtle text-info-emphasis border border-info-subtle font-monospace">
                              {ocrResult.extractedFields.dob}
                            </span>
                          ) : (
                            <span className="text-muted fst-italic">-</span>
                          )}
                        </td>
                        <td><span className="badge bg-light text-dark border">DOB / Date</span></td>
                      </tr>
                      <tr>
                        <td className="font-monospace fw-semibold text-primary">gender</td>
                        <td>{ocrResult.extractedFields.gender || <span className="text-muted fst-italic">-</span>}</td>
                        <td><span className="badge bg-light text-dark border">Gender</span></td>
                      </tr>
                      <tr>
                        <td className="font-monospace fw-semibold text-primary">issueDate</td>
                        <td>{ocrResult.extractedFields.issueDate || <span className="text-muted fst-italic">-</span>}</td>
                        <td><span className="badge bg-light text-dark border">Issue Date</span></td>
                      </tr>
                      <tr>
                        <td className="font-monospace fw-semibold text-primary">expiryDate</td>
                        <td>{ocrResult.extractedFields.expiryDate || <span className="text-muted fst-italic">-</span>}</td>
                        <td><span className="badge bg-light text-dark border">Expiry Date</span></td>
                      </tr>
                      <tr>
                        <td className="font-monospace fw-semibold text-primary">address</td>
                        <td>{ocrResult.extractedFields.address || <span className="text-muted fst-italic">-</span>}</td>
                        <td><span className="badge bg-light text-dark border">Address</span></td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Extra specialized fields if present */}
                {ocrResult.extractedFields.extraFields && Object.keys(ocrResult.extractedFields.extraFields).length > 0 && (
                  <div>
                    <h6 className="fw-semibold mb-2">
                      <i className="bi bi-gear text-secondary me-1"></i>
                      Document Specific Attributes (<code>extraFields</code>)
                    </h6>
                    <div className="table-responsive border rounded">
                      <table className="table table-sm table-striped mb-0 small">
                        <thead className="table-light">
                          <tr>
                            <th style={{ width: '220px' }}>Attribute Key</th>
                            <th>Value</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(ocrResult.extractedFields.extraFields).map(([k, v]) => (
                            <tr key={k}>
                              <td className="font-monospace fw-semibold">{k}</td>
                              <td>{String(v)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-4 text-muted fst-italic">
                No extracted fields available for this document.
              </div>
            )}
          </div>
        )}
        {/* Tab 1: Extracted Text */}
        {activeTab === 'text' && (
          <div className="card card-custom p-4">
            <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
              <div className="input-group input-group-sm" style={{ maxWidth: '300px' }}>
                <span className="input-group-text bg-white">
                  <i className="bi bi-search"></i>
                </span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search in extracted text..."
                  value={textSearch}
                  onChange={(e) => setTextSearch(e.target.value)}
                />
                {textSearch && (
                  <button className="btn btn-outline-secondary" onClick={() => setTextSearch('')}>
                    ✕
                  </button>
                )}
              </div>

              <div className="d-flex gap-2">
                <button
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => handleCopy(ocrResult?.fullText || '')}
                  disabled={!ocrResult?.fullText}
                >
                  <i className={`bi bi-${copied ? 'check-lg text-success' : 'clipboard'} me-1`}></i>
                  {copied ? 'Copied!' : 'Copy Text'}
                </button>
              </div>
            </div>

            <div className="extracted-text-box p-3">
              {ocrResult?.fullText ? highlightedText : (
                <span className="text-muted fst-italic">No extracted text available.</span>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Page by Page */}
        {activeTab === 'pages' && (
          <div className="card card-custom p-4">
            {ocrResult?.pages && ocrResult.pages.length > 0 ? (
              <div>
                {/* Page Navigation */}
                <div className="d-flex align-items-center justify-content-between mb-3 border-bottom pb-3 flex-wrap gap-2">
                  <div className="d-flex align-items-center gap-2">
                    <span className="fw-semibold">Page:</span>
                    {ocrResult.pages.map((p) => (
                      <button
                        key={p.pageNumber}
                        className={`btn btn-sm ${selectedPageNum === p.pageNumber ? 'btn-primary' : 'btn-outline-secondary'}`}
                        onClick={() => setSelectedPageNum(p.pageNumber)}
                      >
                        {p.pageNumber}
                      </button>
                    ))}
                  </div>

                  {selectedPage && (
                    <div className="d-flex align-items-center gap-3">
                      <span className="small text-muted">Page Confidence:</span>
                      <ConfidenceBar confidence={selectedPage.confidence} />
                    </div>
                  )}
                </div>

                {selectedPage && (
                  <div className="row g-4">
                    <div className="col-lg-7">
                      <h6 className="fw-semibold mb-2">Page {selectedPage.pageNumber} Content</h6>
                      <div className="extracted-text-box p-3" style={{ minHeight: '300px' }}>
                        {selectedPage.text || <span className="text-muted fst-italic">Empty page</span>}
                      </div>
                    </div>

                    <div className="col-lg-5">
                      <h6 className="fw-semibold mb-2">
                        Detected Word Blocks ({selectedPage.blocks?.length || 0})
                      </h6>
                      <div className="table-responsive border rounded" style={{ maxHeight: '350px', overflowY: 'auto' }}>
                        <table className="table table-sm table-striped mb-0 small">
                          <thead className="table-light sticky-top">
                            <tr>
                              <th>Text</th>
                              <th>BBox (x,y,w,h)</th>
                              <th>Conf</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selectedPage.blocks?.slice(0, 100).map((b, i) => (
                              <tr key={i}>
                                <td className="fw-semibold text-truncate" style={{ maxWidth: '120px' }}>
                                  {b.text}
                                </td>
                                <td className="text-muted font-monospace">
                                  {b.x},{b.y},{b.width},{b.height}
                                </td>
                                <td>
                                  <span className={`badge ${b.confidence < 70 ? 'bg-danger' : b.confidence < 85 ? 'bg-warning text-dark' : 'bg-success'}`}>
                                    {b.confidence}%
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <small className="text-muted mt-1 d-block">
                        Showing up to 100 detected word blocks for this page.
                      </small>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-4 text-muted">No page details available.</div>
            )}
          </div>
        )}

        {/* Tab 3: JSON View */}
        {activeTab === 'json' && (
          <div className="card card-custom p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <span className="fw-semibold text-muted small">Standardized OCR Output Schema</span>
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={() => handleCopy(JSON.stringify(ocrResult, null, 2))}
              >
                <i className={`bi bi-${copied ? 'check-lg text-success' : 'clipboard'} me-1`}></i>
                {copied ? 'Copied JSON!' : 'Copy JSON'}
              </button>
            </div>
            <pre className="json-pre-box p-3 mb-0">
              <code>{JSON.stringify(ocrResult, null, 2)}</code>
            </pre>
          </div>
        )}

        {/* Tab 4: Audit & Activity */}
        {activeTab === 'audit' && (
          <div className="card card-custom p-4">
            <h6 className="fw-semibold mb-3">Activity & Audit Timeline for Document #{docId}</h6>
            <div className="table-responsive">
              <table className="table table-hover align-middle small mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Timestamp</th>
                    <th>Action</th>
                    <th>Source</th>
                    <th>Status</th>
                    <th>Details</th>
                    <th>Client IP</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="text-nowrap">{new Date(log.createdAt).toLocaleString()}</td>
                      <td><code>{log.action}</code></td>
                      <td>
                        <span className={`badge ${log.source === 'FRONTEND' ? 'bg-primary' : 'bg-dark'}`}>
                          {log.source}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${log.status === 'SUCCESS' ? 'bg-success' : log.status === 'FAILED' ? 'bg-danger' : 'bg-secondary'}`}>
                          {log.status}
                        </span>
                      </td>
                      <td>{log.details}</td>
                      <td className="text-muted">{log.ipAddress}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
