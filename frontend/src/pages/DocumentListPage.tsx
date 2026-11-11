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
      const data = await api.listDocuments();
      setDocuments(data);
    } catch (err) {
      console.error('Failed to load documents', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  // Polling for documents when autoRefresh is enabled
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchDocuments();
    }, 3000);
    return () => clearInterval(interval);
  }, [autoRefresh, fetchDocuments]);

  const handleDelete = async (id: number, name: string) => {
    if (!window.confirm(`Are you sure you want to delete "${name}"?`)) return;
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

  const filteredDocs = documents.filter((doc) => {
    const matchesSearch = doc.originalFileName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || doc.status === statusFilter;
    const matchesType = typeFilter === 'ALL' || doc.documentType === typeFilter;
    return matchesSearch && matchesStatus && matchesType;
  });

  return (
    <div className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
        <div>
          <h2 className="fw-bold mb-1">Document Processing History</h2>
          <p className="text-muted small mb-0">
            Track OCR jobs, view extracted text, inspect confidence, and download output.
          </p>
        </div>
        <div className="d-flex align-items-center gap-2">
          <button
            className={`btn btn-sm ${autoRefresh ? 'btn-outline-success' : 'btn-outline-secondary'}`}
            onClick={() => setAutoRefresh(!autoRefresh)}
          >
            <i className={`bi bi-${autoRefresh ? 'arrow-repeat' : 'pause-circle'} me-1`}></i>
            Auto-refresh {autoRefresh ? 'ON' : 'OFF'}
          </button>
          <button
            className="btn btn-sm btn-primary"
            onClick={() => navigate('/')}
          >
            <i className="bi bi-cloud-arrow-up me-1"></i> Upload New
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="card card-custom p-3 mb-4">
        <div className="row g-2 align-items-center">
          <div className="col-md-5">
            <div className="input-group input-group-sm">
              <span className="input-group-text bg-white">
                <i className="bi bi-search text-muted"></i>
              </span>
              <input
                type="text"
                className="form-control"
                placeholder="Search by file name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button className="btn btn-outline-secondary" onClick={() => setSearchQuery('')}>
                  Clear
                </button>
              )}
            </div>
          </div>
          <div className="col-md-3">
            <div className="d-flex align-items-center gap-1">
              <label className="small text-muted mb-0 text-nowrap">Doc Type:</label>
              <select
                className="form-select form-select-sm"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="ALL">All Types</option>
                {Object.entries(DOCUMENT_TYPE_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="col-md-2">
            <div className="d-flex align-items-center gap-1">
              <label className="small text-muted mb-0 text-nowrap">Status:</label>
              <select
                className="form-select form-select-sm"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All ({documents.length})</option>
                <option value="COMPLETED">Completed</option>
                <option value="PROCESSING">Processing</option>
                <option value="QUEUED">Queued</option>
                <option value="FAILED">Failed</option>
                <option value="UPLOADED">Uploaded</option>
              </select>
            </div>
          </div>
          <div className="col-md-2 text-md-end text-muted small">
            Showing {filteredDocs.length} of {documents.length}
          </div>
        </div>
      </div>

      {/* Documents Table */}
      <div className="card card-custom overflow-hidden">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
            <p className="mt-2 text-muted small">Loading documents...</p>
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="text-center py-5">
            <i className="bi bi-folder-x fs-1 text-muted"></i>
            <h5 className="mt-2">No documents found</h5>
            <p className="text-muted small">
              {searchQuery || statusFilter !== 'ALL'
                ? 'Try adjusting your search query or filter.'
                : 'Upload your first document to begin text extraction and OCR.'}
            </p>
            <button className="btn btn-primary btn-sm mt-2" onClick={() => navigate('/')}>
              Upload Document
            </button>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th style={{ width: '40px' }}>#</th>
                  <th>Document Name</th>
                  <th>Document Type</th>
                  <th>Format & Size</th>
                  <th>Status</th>
                  <th>Extractions</th>
                  <th>API / Web Hits</th>
                  <th>Uploaded At</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDocs.map((doc) => (
                  <tr key={doc.id}>
                    <td className="text-muted small">{doc.id}</td>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <i className="bi bi-file-earmark-text text-primary fs-5"></i>
                        <span
                          className="fw-semibold text-primary"
                          style={{ cursor: 'pointer' }}
                          onClick={() => navigate(`/documents/${doc.id}`)}
                        >
                          {doc.originalFileName}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="badge bg-primary-subtle text-primary border border-primary-subtle">
                        {DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType || 'Others'}
                      </span>
                    </td>
                    <td>
                      <span className="badge bg-light text-dark border me-1">
                        {doc.originalFileName.split('.').pop()?.toUpperCase()}
                      </span>
                      <span className="text-muted small">{formatFileSize(doc.fileSize)}</span>
                    </td>
                    <td>
                      <StatusBadge status={doc.status} />
                    </td>
                    <td>
                      <span className="badge bg-secondary-subtle text-secondary border">
                        {doc.extractionCount}x
                      </span>
                    </td>
                    <td>
                      <span className="small text-muted" title="API calls / Frontend clicks">
                        <i className="bi bi-terminal text-info me-1"></i>{doc.apiAccessCount}
                        {' / '}
                        <i className="bi bi-browser-chrome text-primary me-1"></i>{doc.frontendAccessCount}
                      </span>
                    </td>
                    <td className="small text-muted">{formatDate(doc.createdAt)}</td>
                    <td className="text-end">
                      <div className="btn-group btn-group-sm">
                        <button
                          className="btn btn-outline-primary"
                          onClick={() => navigate(`/documents/${doc.id}`)}
                          title="View OCR Results"
                        >
                          <i className="bi bi-eye"></i> View
                        </button>

                        {doc.status === 'FAILED' && (
                          <button
                            className="btn btn-outline-warning"
                            onClick={() => handleRetry(doc.id)}
                            disabled={actionLoadingId === doc.id}
                            title="Retry OCR Processing"
                          >
                            <i className="bi bi-arrow-clockwise"></i> Retry
                          </button>
                        )}

                        {doc.status === 'COMPLETED' && (
                          <>
                            <button
                              className="btn btn-outline-secondary"
                              onClick={() => api.downloadResult(doc.id, 'txt', doc.originalFileName)}
                              title="Download Text"
                            >
                              <i className="bi bi-file-text"></i>
                            </button>
                            <button
                              className="btn btn-outline-secondary"
                              onClick={() => api.downloadResult(doc.id, 'json', doc.originalFileName)}
                              title="Download JSON"
                            >
                              <i className="bi bi-braces"></i>
                            </button>
                          </>
                        )}

                        <button
                          className="btn btn-outline-danger"
                          onClick={() => handleDelete(doc.id, doc.originalFileName)}
                          disabled={actionLoadingId === doc.id}
                          title="Delete Document"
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
