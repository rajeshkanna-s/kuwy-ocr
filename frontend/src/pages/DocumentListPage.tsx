import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import type { DocumentItem } from '../types';
import { DOCUMENT_TYPE_LABELS } from '../types';
import { StatusBadge } from '../components/StatusBadge';

export const DocumentListPage: React.FC = () => {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [formatFilter, setFormatFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [langFilter, setLangFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'size_desc' | 'size_asc' | 'hits_desc' | 'runs_desc'>('newest');

  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showReports, setShowReports] = useState(true);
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

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchDocuments();
    }, 4000);
    return () => clearInterval(interval);
  }, [autoRefresh, fetchDocuments]);

  const handleDelete = async (id: number, name: string) => {
    if (!window.confirm(`Delete document #${id} ("${name}")?`)) return;
    try {
      setActionLoadingId(id);
      await api.deleteDocument(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    } catch {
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
    } catch {
      alert('Failed to trigger reprocessing');
    } finally {
      setActionLoadingId(null);
    }
  };

  const getFileExtension = (filename: string): string => {
    const parts = filename.split('.');
    return parts.length > 1 ? parts.pop()!.toUpperCase() : 'UNKNOWN';
  };

  const formatFileSize = (bytes: number): string => {
    if (!bytes || bytes === 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatDate = (isoStr: string): string => {
    if (!isoStr) return '-';
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) +
        ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return isoStr;
    }
  };

  // Filtered and Sorted Documents
  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = documents.filter((doc) => {
      const ext = getFileExtension(doc.originalFileName);
      const matchesQuery =
        !q ||
        doc.originalFileName.toLowerCase().includes(q) ||
        String(doc.id).includes(q) ||
        (doc.fileType && doc.fileType.toLowerCase().includes(q)) ||
        ext.toLowerCase().includes(q) ||
        (DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType).toLowerCase().includes(q);

      const matchesType = typeFilter === 'ALL' || doc.documentType === typeFilter;
      const matchesStatus = statusFilter === 'ALL' || doc.status === statusFilter;
      const matchesLang = langFilter === 'ALL' || (doc.language || 'eng').toLowerCase() === langFilter.toLowerCase();

      let matchesFormat = true;
      if (formatFilter !== 'ALL') {
        if (formatFilter === 'JPG') matchesFormat = ext === 'JPG' || ext === 'JPEG';
        else if (formatFilter === 'DOC') matchesFormat = ext === 'DOC' || ext === 'DOCX';
        else matchesFormat = ext === formatFilter;
      }

      return matchesQuery && matchesType && matchesStatus && matchesLang && matchesFormat;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') return a.id - b.id;
      if (sortBy === 'size_desc') return (b.fileSize || 0) - (a.fileSize || 0);
      if (sortBy === 'size_asc') return (a.fileSize || 0) - (b.fileSize || 0);
      if (sortBy === 'hits_desc') {
        const hitsB = (b.apiAccessCount || 0) + (b.frontendAccessCount || 0);
        const hitsA = (a.apiAccessCount || 0) + (a.frontendAccessCount || 0);
        return hitsB - hitsA;
      }
      if (sortBy === 'runs_desc') return (b.extractionCount || 0) - (a.extractionCount || 0);
      return b.id - a.id; // newest
    });
  }, [documents, searchQuery, typeFilter, formatFilter, statusFilter, langFilter, sortBy]);

  // Analytics & Report Aggregations
  const stats = useMemo(() => {
    const total = documents.length;
    const completed = documents.filter((d) => d.status === 'COMPLETED').length;
    const failed = documents.filter((d) => d.status === 'FAILED').length;
    const active = documents.filter((d) => d.status === 'PROCESSING' || d.status === 'QUEUED').length;
    const totalBytes = documents.reduce((acc, d) => acc + (d.fileSize || 0), 0);
    const totalRuns = documents.reduce((acc, d) => acc + (d.extractionCount || 0), 0);
    const apiHits = documents.reduce((acc, d) => acc + (d.apiAccessCount || 0), 0);
    const webHits = documents.reduce((acc, d) => acc + (d.frontendAccessCount || 0), 0);

    const byFormat: Record<string, number> = {};
    const byDocType: Record<string, number> = {};

    documents.forEach((d) => {
      const ext = getFileExtension(d.originalFileName);
      const normExt = ext === 'JPEG' ? 'JPG' : ext === 'DOCX' ? 'DOC' : ext;
      byFormat[normExt] = (byFormat[normExt] || 0) + 1;
      byDocType[d.documentType] = (byDocType[d.documentType] || 0) + 1;
    });

    return {
      total,
      completed,
      failed,
      active,
      totalBytes,
      totalRuns,
      apiHits,
      webHits,
      totalHits: apiHits + webHits,
      byFormat,
      byDocType,
    };
  }, [documents]);

  const exportCsvReport = () => {
    const headers = [
      'ID',
      'File Name',
      'Format',
      'MIME Type',
      'Document Type',
      'File Size (Bytes)',
      'File Size (Formatted)',
      'Language',
      'Status',
      'Extraction Runs',
      'API Hits',
      'Web Hits',
      'Total Hits',
      'Created At',
      'Updated At',
    ];
    const rows = filteredDocs.map((d) => [
      d.id,
      `"${(d.originalFileName || '').replace(/"/g, '""')}"`,
      getFileExtension(d.originalFileName),
      d.fileType,
      d.documentType,
      d.fileSize,
      formatFileSize(d.fileSize),
      d.language,
      d.status,
      d.extractionCount,
      d.apiAccessCount,
      d.frontendAccessCount,
      (d.apiAccessCount || 0) + (d.frontendAccessCount || 0),
      d.createdAt,
      d.updatedAt,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kuwy_ocr_documents_report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setTypeFilter('ALL');
    setFormatFilter('ALL');
    setStatusFilter('ALL');
    setLangFilter('ALL');
    setSortBy('newest');
  };

  const renderFormatBadge = (filename: string) => {
    const ext = getFileExtension(filename);
    const palette: Record<string, { bg: string; color: string; icon: string }> = {
      JPG: { bg: '#eff6ff', color: '#2563eb', icon: 'bi-filetype-jpg' },
      JPEG: { bg: '#eff6ff', color: '#2563eb', icon: 'bi-filetype-jpg' },
      PNG: { bg: '#ecfeff', color: '#0891b2', icon: 'bi-filetype-png' },
      PDF: { bg: '#fef2f2', color: '#dc2626', icon: 'bi-filetype-pdf' },
      TXT: { bg: '#f0fdf4', color: '#16a34a', icon: 'bi-filetype-txt' },
      DOC: { bg: '#eef2ff', color: '#4f46e5', icon: 'bi-filetype-doc' },
      DOCX: { bg: '#eef2ff', color: '#4f46e5', icon: 'bi-filetype-docx' },
    };
    const style = palette[ext] || { bg: '#f1f5f9', color: '#475569', icon: 'bi-file-earmark' };

    return (
      <span
        className="d-inline-flex align-items-center gap-1 font-monospace"
        style={{
          background: style.bg,
          color: style.color,
          border: `1px solid ${style.color}30`,
          padding: '2px 8px',
          borderRadius: '5px',
          fontSize: '0.73rem',
          fontWeight: 700,
        }}
      >
        <i className={`bi ${style.icon}`}></i>
        .{ext}
      </span>
    );
  };

  return (
    <div className="container-fluid px-lg-4 px-3 py-3">
      {/* Slim Top Action Bar */}
      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <div className="d-flex align-items-center gap-2">
          <h4 className="fw-bold mb-0 text-slate-900">Document Repository</h4>
          <span className="badge bg-secondary-subtle text-secondary border font-monospace">
            {filteredDocs.length} / {documents.length} records
          </span>
        </div>

        <div className="d-flex align-items-center gap-2 flex-wrap">
          <button
            className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1"
            onClick={() => setShowReports(!showReports)}
          >
            <i className={`bi bi-bar-chart-steps`}></i>
            <span>{showReports ? 'Hide Reports' : 'Show Reports'}</span>
          </button>

          <button
            className="btn btn-sm btn-outline-success d-flex align-items-center gap-1"
            onClick={exportCsvReport}
            disabled={filteredDocs.length === 0}
          >
            <i className="bi bi-file-earmark-spreadsheet"></i>
            <span>Export CSV</span>
          </button>

          <button
            className={`btn btn-sm ${autoRefresh ? 'btn-outline-primary' : 'btn-outline-secondary'} d-flex align-items-center gap-1.5`}
            onClick={() => setAutoRefresh(!autoRefresh)}
          >
            <span className={`live-dot ${autoRefresh ? '' : 'opacity-25'}`} style={{ width: '6px', height: '6px' }}></span>
            <span>Auto-Sync {autoRefresh ? 'ON' : 'OFF'}</span>
          </button>

          <button
            className="btn btn-sm btn-primary fw-semibold d-flex align-items-center gap-1.5"
            onClick={() => navigate('/')}
          >
            <i className="bi bi-plus-lg"></i>
            <span>New Upload</span>
          </button>
        </div>
      </div>

      {/* Collapsible Reports & Analytics Summary */}
      {showReports && (
        <div className="mb-3">
          {/* 6 Slim KPI Cards */}
          <div className="row g-2 mb-2">
            <div className="col-xl-2 col-md-4 col-6">
              <div className="card-enterprise p-2.5 px-3">
                <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '0.68rem' }}>Total Files</div>
                <div className="d-flex align-items-baseline justify-content-between mt-0.5">
                  <span className="fs-4 fw-bolder text-slate-900">{stats.total}</span>
                  <span className="small text-muted font-monospace">{formatFileSize(stats.totalBytes)}</span>
                </div>
              </div>
            </div>

            <div className="col-xl-2 col-md-4 col-6">
              <div className="card-enterprise p-2.5 px-3">
                <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '0.68rem' }}>Completed</div>
                <div className="d-flex align-items-baseline justify-content-between mt-0.5">
                  <span className="fs-4 fw-bolder text-success">{stats.completed}</span>
                  <span className="badge bg-success-subtle text-success">
                    {stats.total ? Math.round((stats.completed / stats.total) * 100) : 0}%
                  </span>
                </div>
              </div>
            </div>

            <div className="col-xl-2 col-md-4 col-6">
              <div className="card-enterprise p-2.5 px-3">
                <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '0.68rem' }}>Queue / Failed</div>
                <div className="d-flex align-items-baseline justify-content-between mt-0.5">
                  <span className="fs-4 fw-bolder text-warning">{stats.active}</span>
                  <span className="badge bg-danger-subtle text-danger">{stats.failed} Failed</span>
                </div>
              </div>
            </div>

            <div className="col-xl-2 col-md-4 col-6">
              <div className="card-enterprise p-2.5 px-3">
                <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '0.68rem' }}>OCR Runs</div>
                <div className="d-flex align-items-baseline justify-content-between mt-0.5">
                  <span className="fs-4 fw-bolder text-primary">{stats.totalRuns}x</span>
                  <span className="small text-muted">Extractions</span>
                </div>
              </div>
            </div>

            <div className="col-xl-2 col-md-4 col-6">
              <div className="card-enterprise p-2.5 px-3">
                <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '0.68rem' }}>API Access</div>
                <div className="d-flex align-items-baseline justify-content-between mt-0.5">
                  <span className="fs-4 fw-bolder text-indigo-600">{stats.apiHits}</span>
                  <span className="small text-muted">REST Hits</span>
                </div>
              </div>
            </div>

            <div className="col-xl-2 col-md-4 col-6">
              <div className="card-enterprise p-2.5 px-3">
                <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '0.68rem' }}>Web Access</div>
                <div className="d-flex align-items-baseline justify-content-between mt-0.5">
                  <span className="fs-4 fw-bolder text-slate-800">{stats.webHits}</span>
                  <span className="small text-muted">Total: {stats.totalHits}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Distribution Pills (Format & Document Type Breakdown) */}
          <div className="card-enterprise p-2.5 px-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
            <div className="d-flex align-items-center gap-1.5 flex-wrap">
              <span className="small fw-bold text-muted me-1" style={{ fontSize: '0.74rem' }}>FORMATS:</span>
              {Object.entries(stats.byFormat).map(([fmt, count]) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormatFilter(formatFilter === fmt ? 'ALL' : fmt)}
                  className={`btn btn-sm py-0.5 px-2 font-monospace ${formatFilter === fmt ? 'btn-primary' : 'btn-light border'}`}
                  style={{ fontSize: '0.73rem', fontWeight: 600 }}
                >
                  .{fmt} <span className="opacity-75">({count})</span>
                </button>
              ))}
            </div>

            <div className="d-flex align-items-center gap-1.5 flex-wrap">
              <span className="small fw-bold text-muted me-1" style={{ fontSize: '0.74rem' }}>TYPES:</span>
              {Object.entries(stats.byDocType).map(([dt, count]) => (
                <button
                  key={dt}
                  type="button"
                  onClick={() => setTypeFilter(typeFilter === dt ? 'ALL' : dt)}
                  className={`btn btn-sm py-0.5 px-2 ${typeFilter === dt ? 'btn-dark' : 'btn-light border'}`}
                  style={{ fontSize: '0.73rem', fontWeight: 600 }}
                >
                  {DOCUMENT_TYPE_LABELS[dt as keyof typeof DOCUMENT_TYPE_LABELS] || dt} <span className="opacity-75">({count})</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Multi-Criteria Filter Bar */}
      <div className="card-enterprise p-2.5 mb-3">
        <div className="row g-2 align-items-center">
          <div className="col-xl-3 col-md-4">
            <div className="input-group input-group-sm">
              <span className="input-group-text bg-white text-muted"><i className="bi bi-search"></i></span>
              <input
                type="text"
                className="form-control"
                placeholder="Search file name, #ID, MIME, type..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="col-xl-2 col-md-3 col-6">
            <select className="form-select form-select-sm" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="ALL">All Document Types</option>
              {Object.entries(DOCUMENT_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>{label}</option>
              ))}
            </select>
          </div>

          <div className="col-xl-2 col-md-2 col-6">
            <select className="form-select form-select-sm" value={formatFilter} onChange={(e) => setFormatFilter(e.target.value)}>
              <option value="ALL">All File Formats</option>
              <option value="JPG">.JPG / .JPEG</option>
              <option value="PNG">.PNG</option>
              <option value="PDF">.PDF</option>
              <option value="DOC">.DOC / .DOCX</option>
              <option value="TXT">.TXT</option>
            </select>
          </div>

          <div className="col-xl-1 col-md-2 col-4">
            <select className="form-select form-select-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">Status: All</option>
              <option value="COMPLETED">Completed</option>
              <option value="PROCESSING">Processing</option>
              <option value="QUEUED">Queued</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>

          <div className="col-xl-1 col-md-2 col-4">
            <select className="form-select form-select-sm" value={langFilter} onChange={(e) => setLangFilter(e.target.value)}>
              <option value="ALL">Lang: All</option>
              <option value="eng">ENG</option>
              <option value="hin">HIN</option>
              <option value="tam">TAM</option>
            </select>
          </div>

          <div className="col-xl-2 col-md-3 col-4">
            <select className="form-select form-select-sm" value={sortBy} onChange={(e) => setSortBy(e.target.value as any)}>
              <option value="newest">Sort: Newest First</option>
              <option value="oldest">Sort: Oldest First</option>
              <option value="size_desc">Size: Largest First</option>
              <option value="size_asc">Size: Smallest First</option>
              <option value="hits_desc">Hits: Most Accessed</option>
              <option value="runs_desc">Runs: Most Extracted</option>
            </select>
          </div>

          <div className="col-xl-1 col-md-2 col-12 d-flex gap-1">
            <button className="btn btn-sm btn-outline-secondary w-100" onClick={resetFilters} title="Reset All Filters">
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Comprehensive Data Table */}
      <div className="card-enterprise overflow-hidden">
        {loading ? (
          <div className="p-5 text-center text-muted">
            <div className="spinner-border spinner-border-sm text-primary me-2"></div>
            <span>Loading repository...</span>
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="p-5 text-center text-muted">
            <i className="bi bi-folder-x fs-2 d-block mb-2"></i>
            <div className="fw-bold text-slate-800">No matching documents</div>
            <button className="btn btn-sm btn-outline-primary mt-2" onClick={resetFilters}>
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table-enterprise" style={{ fontSize: '0.84rem' }}>
              <thead>
                <tr>
                  <th style={{ width: '65px' }}>ID</th>
                  <th>File Name</th>
                  <th>Format</th>
                  <th>MIME Type</th>
                  <th>Document Type</th>
                  <th>File Size</th>
                  <th>Lang</th>
                  <th>Status</th>
                  <th className="text-center">Runs</th>
                  <th className="text-center">API Hits</th>
                  <th className="text-center">Web Hits</th>
                  <th className="text-center">Total</th>
                  <th>Uploaded At</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDocs.map((doc) => {
                  const totalDocHits = (doc.apiAccessCount || 0) + (doc.frontendAccessCount || 0);
                  return (
                    <tr key={doc.id}>
                      <td className="font-monospace fw-bold text-muted">#{doc.id}</td>

                      <td>
                        <span
                          className="fw-bold text-primary text-decoration-none d-inline-block text-truncate"
                          style={{ maxWidth: '210px', cursor: 'pointer' }}
                          onClick={() => navigate(`/documents/${doc.id}`)}
                          title={doc.originalFileName}
                        >
                          {doc.originalFileName}
                        </span>
                      </td>

                      <td>{renderFormatBadge(doc.originalFileName)}</td>

                      <td>
                        <span className="text-muted font-monospace" style={{ fontSize: '0.75rem' }}>
                          {doc.fileType || '-'}
                        </span>
                      </td>

                      <td>
                        <span
                          className="badge"
                          style={{
                            background: '#f1f5f9',
                            color: '#1e293b',
                            border: '1px solid #cbd5e1',
                            fontWeight: 600,
                            fontSize: '0.75rem',
                          }}
                        >
                          {DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType}
                        </span>
                      </td>

                      <td>
                        <div className="fw-semibold font-monospace text-slate-800" style={{ fontSize: '0.8rem' }}>
                          {formatFileSize(doc.fileSize)}
                        </div>
                        <div className="text-muted font-monospace" style={{ fontSize: '0.68rem' }}>
                          {(doc.fileSize || 0).toLocaleString()} B
                        </div>
                      </td>

                      <td>
                        <span className="badge bg-light text-dark border font-monospace" style={{ fontSize: '0.7rem' }}>
                          {(doc.language || 'eng').toUpperCase()}
                        </span>
                      </td>

                      <td>
                        <StatusBadge status={doc.status} />
                      </td>

                      <td className="text-center font-monospace fw-semibold">
                        {doc.extractionCount || 0}x
                      </td>

                      <td className="text-center font-monospace text-primary fw-semibold">
                        {doc.apiAccessCount || 0}
                      </td>

                      <td className="text-center font-monospace text-success fw-semibold">
                        {doc.frontendAccessCount || 0}
                      </td>

                      <td className="text-center">
                        <span className="badge bg-dark font-monospace" style={{ fontSize: '0.72rem' }}>
                          {totalDocHits}
                        </span>
                      </td>

                      <td className="text-muted text-nowrap" style={{ fontSize: '0.76rem' }}>
                        {formatDate(doc.createdAt)}
                      </td>

                      <td className="text-end text-nowrap">
                        <div className="btn-group btn-group-sm">
                          <button
                            className="btn btn-primary py-0.5 px-2"
                            onClick={() => navigate(`/documents/${doc.id}`)}
                            title="Open Result"
                          >
                            <i className="bi bi-eye"></i>
                          </button>
                          <button
                            className="btn btn-outline-secondary py-0.5 px-2"
                            onClick={() => api.downloadResult(doc.id, 'json', doc.originalFileName)}
                            disabled={doc.status !== 'COMPLETED'}
                            title="Download JSON"
                          >
                            <i className="bi bi-filetype-json"></i>
                          </button>
                          <button
                            className="btn btn-outline-secondary py-0.5 px-2"
                            onClick={() => api.downloadResult(doc.id, 'txt', doc.originalFileName)}
                            disabled={doc.status !== 'COMPLETED'}
                            title="Download TXT"
                          >
                            <i className="bi bi-filetype-txt"></i>
                          </button>
                          <button
                            className="btn btn-outline-warning py-0.5 px-2"
                            onClick={() => handleRetry(doc.id)}
                            disabled={actionLoadingId === doc.id}
                            title="Reprocess OCR"
                          >
                            <i className="bi bi-arrow-clockwise"></i>
                          </button>
                          <button
                            className="btn btn-outline-danger py-0.5 px-2"
                            onClick={() => handleDelete(doc.id, doc.originalFileName)}
                            disabled={actionLoadingId === doc.id}
                            title="Delete"
                          >
                            <i className="bi bi-trash"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
