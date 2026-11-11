import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import type { DocumentItem } from '../types';
import { DOCUMENT_TYPE_LABELS } from '../types';
import { StatusBadge } from '../components/StatusBadge';

export const DocumentListPage: React.FC = () => {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

  const fetchDocuments = useCallback(async () => {
    try {
      const data = await api.listDocuments(searchQuery, typeFilter !== 'ALL' ? typeFilter : undefined, statusFilter !== 'ALL' ? statusFilter : undefined);
      setDocuments(data);
    } catch (err) {
      console.error('Failed to load documents', err);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, typeFilter, statusFilter]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  // Polling for documents when autoRefresh is enabled
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchDocuments();
    }, 3500);
    return () => clearInterval(interval);
  }, [autoRefresh, fetchDocuments]);

  const handleDelete = async (id: number, name: string) => {
    if (!window.confirm(`Permanently remove document record "${name}" from MySQL?`)) return;
    try {
      setActionLoadingId(id);
      await api.deleteDocument(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      alert('Failed to delete document');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleRetry = async (id: number) => {
    try {
      setActionLoadingId(id);
      await api.retryProcessing(id);
      await fetchDocuments();
    } catch (err) {
      alert('Failed to trigger reprocessing');
    } finally {
      setActionLoadingId(null);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  const formatDate = (isoStr: string): string => {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return isoStr;
    }
  };

  // Metrics
  const totalDocs = documents.length;
  const completedDocs = documents.filter((d) => d.status === 'COMPLETED').length;
  const processingDocs = documents.filter((d) => d.status === 'PROCESSING' || d.status === 'QUEUED').length;
  const totalHits = documents.reduce((acc, d) => acc + (d.apiAccessCount || 0) + (d.frontendAccessCount || 0), 0);

  const getFormatBadge = (filename: string) => {
    const ext = filename.split('.').pop()?.toUpperCase() || 'FILE';
    let bg = '#64748b';
    let icon = 'bi-file-earmark';
    if (ext === 'PDF') { bg = '#ef4444'; icon = 'bi-file-earmark-pdf'; }
    if (['JPG', 'JPEG', 'PNG'].includes(ext)) { bg = '#3b82f6'; icon = 'bi-file-earmark-image'; }
    if (['DOC', 'DOCX'].includes(ext)) { bg = '#2563eb'; icon = 'bi-file-earmark-word'; }
    if (ext === 'TXT') { bg = '#10b981'; icon = 'bi-file-earmark-text'; }

    return (
      <div
        style={{
          width: '36px',
          height: '36px',
          borderRadius: '8px',
          background: `${bg}15`,
          color: bg,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '1.1rem',
          flexShrink: 0
        }}
      >
        <i className={`bi ${icon}`}></i>
      </div>
    );
  };

  return (
    <div className="container-fluid px-lg-5 px-3 py-4">
      {/* Top Header */}
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
        <div>
          <h2 className="fw-bolder mb-1 text-slate-900">Document Repository & History</h2>
          <p className="text-muted small mb-0">
            Search, filter, and inspect processed OCR extractions, standardized entities, and telemetry.
          </p>
        </div>

        <div className="d-flex align-items-center gap-2">
          {/* Auto Refresh Toggle */}
          <div className="d-flex align-items-center gap-2 px-3 py-1.5 rounded-pill border bg-white small me-2">
            <span className={`live-dot ${autoRefresh ? '' : 'opacity-25'}`}></span>
            <span className="text-muted">Auto-Refresh:</span>
            <button
              className={`btn btn-sm py-0 px-1.5 ${autoRefresh ? 'btn-primary' : 'btn-outline-secondary'}`}
              style={{ fontSize: '0.75rem', fontWeight: 600 }}
              onClick={() => setAutoRefresh(!autoRefresh)}
            >
              {autoRefresh ? 'ON' : 'OFF'}
            </button>
          </div>

          <button
            className="btn btn-primary fw-semibold d-flex align-items-center gap-2 shadow-sm"
            onClick={() => navigate('/')}
            style={{ background: 'linear-gradient(135deg, #2563eb, #4f46e5)', border: 'none', borderRadius: '10px' }}
          >
            <i className="bi bi-cloud-arrow-up-fill"></i>
            <span>Upload Documents</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Row */}
      <div className="row g-3 mb-4">
        <div className="col-xl-3 col-sm-6">
          <div className="metric-card">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-muted small text-uppercase fw-bold">Total Documents</span>
              <div className="metric-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                <i className="bi bi-folder2"></i>
              </div>
            </div>
            <div className="fs-3 fw-bolder text-slate-900">{totalDocs}</div>
            <div className="text-muted small mt-1">Saved in MySQL <code>kuwy_ocr_db</code></div>
          </div>
        </div>

        <div className="col-xl-3 col-sm-6">
          <div className="metric-card">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-muted small text-uppercase fw-bold">Extracted Successfully</span>
              <div className="metric-icon" style={{ background: '#f0fdf4', color: '#16a34a' }}>
                <i className="bi bi-check2-circle"></i>
              </div>
            </div>
            <div className="fs-3 fw-bolder text-slate-900">{completedDocs}</div>
            <div className="text-muted small mt-1">
              {totalDocs > 0 ? ((completedDocs / totalDocs) * 100).toFixed(0) : 100}% Completion rate
            </div>
          </div>
        </div>

        <div className="col-xl-3 col-sm-6">
          <div className="metric-card">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-muted small text-uppercase fw-bold">In-Progress / Queue</span>
              <div className="metric-icon" style={{ background: '#fffbeb', color: '#d97706' }}>
                <i className="bi bi-hourglass-split"></i>
              </div>
            </div>
            <div className="fs-3 fw-bolder text-slate-900">{processingDocs}</div>
            <div className="text-muted small mt-1">Asynchronous OCR workers</div>
          </div>
        </div>

        <div className="col-xl-3 col-sm-6">
          <div className="metric-card">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-muted small text-uppercase fw-bold">Access Telemetry</span>
              <div className="metric-icon" style={{ background: '#eef2ff', color: '#6366f1' }}>
                <i className="bi bi-bar-chart-line"></i>
              </div>
            </div>
            <div className="fs-3 fw-bolder text-slate-900">{totalHits} Hits</div>
            <div className="text-muted small mt-1">Combined REST API & Frontend requests</div>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="card-enterprise p-3 mb-4">
        <div className="row g-2 align-items-center">
          {/* Full text search */}
          <div className="col-lg-5 col-md-6">
            <div className="input-group">
              <span className="input-group-text bg-white border-end-0 text-muted">
                <i className="bi bi-search"></i>
              </span>
              <input
                type="text"
                className="form-control border-start-0"
                placeholder="Search by file name, document ID, extracted text..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button className="btn btn-outline-secondary" onClick={() => setSearchQuery('')}>
                  <i className="bi bi-x"></i>
                </button>
              )}
            </div>
          </div>

          {/* Document Type Filter */}
          <div className="col-lg-4 col-md-3">
            <select
              className="form-select"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="ALL">All Document Types</option>
              {Object.entries(DOCUMENT_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="col-lg-2 col-md-3">
            <select
              className="form-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="COMPLETED">Completed</option>
              <option value="PROCESSING">Processing</option>
              <option value="QUEUED">QueUED</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>

          {/* Refresh Action */}
          <div className="col-lg-1 text-end">
            <button
              className="btn btn-outline-secondary w-100"
              onClick={fetchDocuments}
              title="Refresh list"
            >
              <i className="bi bi-arrow-clockwise"></i>
            </button>
          </div>
        </div>
      </div>

      {/* Repository Table Card */}
      <div className="card-enterprise overflow-hidden">
        {loading ? (
          <div className="p-5 text-center text-muted">
            <div className="spinner-border text-primary" role="status"></div>
            <div className="mt-2 fw-semibold">Loading documents...</div>
          </div>
        ) : documents.length === 0 ? (
          <div className="p-5 text-center text-muted">
            <i className="bi bi-inbox fs-1 text-secondary opacity-50 mb-3 d-block"></i>
            <h5 className="fw-bold text-slate-800">No documents found</h5>
            <p className="small mb-3">Upload your first document or modify search filters.</p>
            <button className="btn btn-primary btn-sm" onClick={() => navigate('/')}>
              Upload a Document
            </button>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table-enterprise">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Classification</th>
                  <th>Status</th>
                  <th>Size / Lang</th>
                  <th>Telemetry Hits</th>
                  <th>Created</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => (
                  <tr key={doc.id}>
                    {/* Document Name + ID */}
                    <td>
                      <div className="d-flex align-items-center gap-3">
                        {getFormatBadge(doc.originalFileName)}
                        <div>
                          <div
                            className="fw-bold text-slate-900 text-truncate"
                            style={{ maxWidth: '280px', cursor: 'pointer' }}
                            onClick={() => navigate(`/documents/${doc.id}`)}
                            title={doc.originalFileName}
                          >
                            {doc.originalFileName}
                          </div>
                          <div className="text-muted small font-monospace">
                            ID: #{doc.id}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Classification */}
                    <td>
                      <span
                        className="badge px-2.5 py-1.5"
                        style={{
                          background: '#eef2ff',
                          color: '#4338ca',
                          border: '1px solid #c7d2fe',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          borderRadius: '6px'
                        }}
                      >
                        <i className="bi bi-tag-fill me-1"></i>
                        {DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType}
                      </span>
                    </td>

                    {/* Status */}
                    <td>
                      <StatusBadge status={doc.status} />
                    </td>

                    {/* Format / Size */}
                    <td>
                      <div className="small fw-semibold text-slate-800">{formatFileSize(doc.fileSize)}</div>
                      <div className="small text-muted font-monospace">{doc.language.toUpperCase()}</div>
                    </td>

                    {/* Hit Counters */}
                    <td>
                      <div className="d-flex gap-1.5 flex-wrap">
                        <span className="badge bg-light text-dark border font-monospace" title="API accesses">
                          {doc.apiAccessCount} API
                        </span>
                        <span className="badge bg-light text-dark border font-monospace" title="Web UI accesses">
                          {doc.frontendAccessCount} Web
                        </span>
                        <span className="badge bg-primary-subtle text-primary border border-primary-subtle font-monospace" title="Extraction run count">
                          {doc.extractionCount}x run
                        </span>
                      </div>
                    </td>

                    {/* Created */}
                    <td>
                      <div className="small text-muted">
                        {formatDate(doc.createdAt)}
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="text-end">
                      <div className="btn-group btn-group-sm">
                        <button
                          className="btn btn-outline-primary"
                          onClick={() => navigate(`/documents/${doc.id}`)}
                          title="View OCR Result"
                        >
                          <i className="bi bi-eye"></i> View
                        </button>
                        <button
                          className="btn btn-outline-secondary"
                          onClick={() => handleRetry(doc.id)}
                          disabled={actionLoadingId === doc.id}
                          title="Reprocess OCR"
                        >
                          <i className={`bi bi-arrow-clockwise ${actionLoadingId === doc.id ? 'spin' : ''}`}></i>
                        </button>
                        <button
                          className="btn btn-outline-danger"
                          onClick={() => handleDelete(doc.id, doc.originalFileName)}
                          disabled={actionLoadingId === doc.id}
                          title="Delete from MySQL"
                        >
                          <i className="bi bi-trash"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
