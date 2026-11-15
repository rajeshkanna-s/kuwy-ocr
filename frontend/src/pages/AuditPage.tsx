import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import type { AuditLog, DocumentItem } from '../types';
import { DOCUMENT_TYPE_LABELS } from '../types';
import { formatDuration } from '../utils/duration';
import { formatCsvCell } from '../utils/security';

type AuditSortField =
  | 'id'
  | 'createdAt'
  | 'documentId'
  | 'fileName'
  | 'action'
  | 'source'
  | 'status'
  | 'details'
  | 'ipAddress';

const PAGE_SIZE_OPTIONS = [25, 50, 100, 500] as const;
const MAX_PAGES = 100;

export const AuditPage: React.FC = () => {
  const navigate = useNavigate();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [channelFilter, setChannelFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // DataTable Sort & Pagination
  const [sortField, setSortField] = useState<AuditSortField>('id');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [pageSize, setPageSize] = useState<number>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);

  const loadData = async () => {
    setLoading(true);
    try {
      const [fetchedLogs, fetchedDocs] = await Promise.all([
        api.getAuditLogs(1000),
        api.listDocuments(),
      ]);
      setLogs(fetchedLogs);
      setDocuments(fetchedDocs);
    } catch (err) {
      console.error('Failed to load audit data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Reset to page 1 when filters, sort, or pageSize change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, actionFilter, channelFilter, statusFilter, pageSize, sortField, sortOrder]);

  // Map documentId -> DocumentItem for rich columns
  const docMap = useMemo(() => {
    const map: Record<number, DocumentItem> = {};
    documents.forEach((d) => {
      map[d.id] = d;
    });
    return map;
  }, [documents]);

  // Unique actions for filter dropdown & pills
  const actionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    logs.forEach((l) => {
      counts[l.action] = (counts[l.action] || 0) + 1;
    });
    return counts;
  }, [logs]);

  const handleSort = (field: AuditSortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder(field === 'action' || field === 'fileName' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (field: AuditSortField) => {
    if (sortField !== field) {
      return <i className="bi bi-arrow-down-up text-muted opacity-50 ms-1" style={{ fontSize: '0.68rem' }}></i>;
    }
    return sortOrder === 'asc' ? (
      <i className="bi bi-sort-up text-primary ms-1" style={{ fontSize: '0.78rem' }}></i>
    ) : (
      <i className="bi bi-sort-down text-primary ms-1" style={{ fontSize: '0.78rem' }}></i>
    );
  };

  // Filtered & Sorted Logs
  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = logs.filter((l) => {
      const doc = l.documentId ? docMap[l.documentId] : undefined;
      const matchesSearch =
        !q ||
        String(l.id).includes(q) ||
        (l.documentId && String(l.documentId).includes(q)) ||
        (doc && doc.originalFileName.toLowerCase().includes(q)) ||
        (l.action && l.action.toLowerCase().includes(q)) ||
        (l.details && l.details.toLowerCase().includes(q)) ||
        (l.ipAddress && l.ipAddress.toLowerCase().includes(q)) ||
        (l.userAgent && l.userAgent.toLowerCase().includes(q));

      const matchesAction = actionFilter === 'ALL' || l.action === actionFilter;
      const matchesChannel =
        channelFilter === 'ALL' ||
        (channelFilter === 'FRONTEND' && l.source === 'FRONTEND') ||
        (channelFilter === 'API' && (l.source === 'REST_API' || l.source === 'API'));
      const matchesStatus = statusFilter === 'ALL' || l.status === statusFilter;

      return matchesSearch && matchesAction && matchesChannel && matchesStatus;
    });

    return [...list].sort((a, b) => {
      const dir = sortOrder === 'asc' ? 1 : -1;
      switch (sortField) {
        case 'id':
          return (a.id - b.id) * dir;
        case 'createdAt':
          return (new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()) * dir;
        case 'documentId':
          return ((a.documentId || 0) - (b.documentId || 0)) * dir;
        case 'fileName': {
          const nameA = (a.documentId && docMap[a.documentId]?.originalFileName) || '';
          const nameB = (b.documentId && docMap[b.documentId]?.originalFileName) || '';
          return nameA.localeCompare(nameB) * dir;
        }
        case 'action':
          return (a.action || '').localeCompare(b.action || '') * dir;
        case 'source':
          return (a.source || '').localeCompare(b.source || '') * dir;
        case 'status':
          return (a.status || '').localeCompare(b.status || '') * dir;
        case 'details':
          return (a.details || '').localeCompare(b.details || '') * dir;
        case 'ipAddress':
          return (a.ipAddress || '').localeCompare(b.ipAddress || '') * dir;
        default:
          return b.id - a.id;
      }
    });
  }, [logs, docMap, searchQuery, actionFilter, channelFilter, statusFilter, sortField, sortOrder]);

  // Pagination Calculations (Capped at MAX_PAGES = 100)
  const totalFiltered = filteredLogs.length;
  const totalPages = Math.max(1, Math.min(MAX_PAGES, Math.ceil(totalFiltered / pageSize)));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalFiltered);
  const paginatedLogs = useMemo(
    () => filteredLogs.slice(startIndex, endIndex),
    [filteredLogs, startIndex, endIndex]
  );

  // Page numbers window (shows up to 7 page buttons)
  const pageNumbers = useMemo(() => {
    const pages: number[] = [];
    const maxButtons = 7;
    let start = Math.max(1, safePage - Math.floor(maxButtons / 2));
    let end = Math.min(totalPages, start + maxButtons - 1);
    if (end - start + 1 < maxButtons) {
      start = Math.max(1, end - maxButtons + 1);
    }
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  }, [safePage, totalPages]);

  // Telemetry Aggregations
  const metrics = useMemo(() => {
    const totalEvents = logs.length;
    const successEvents = logs.filter((l) => l.status === 'SUCCESS').length;
    const failedEvents = logs.filter((l) => l.status === 'FAILED').length;
    const apiEvents = logs.filter((l) => l.source === 'REST_API' || l.source === 'API').length;
    const webEvents = logs.filter((l) => l.source === 'FRONTEND').length;
    const totalExtractions = documents.reduce((s, d) => s + (d.extractionCount || 0), 0);
    const completedWithTime = documents.filter((d) => d.status === 'COMPLETED' && d.processingTimeMs && d.processingTimeMs > 0);
    const avgDurationMs = completedWithTime.length > 0
      ? Math.round(completedWithTime.reduce((acc, d) => acc + (d.processingTimeMs || 0), 0) / completedWithTime.length)
      : 0;

    return {
      totalEvents,
      successEvents,
      failedEvents,
      apiEvents,
      webEvents,
      totalExtractions,
      avgDurationMs,
    };
  }, [logs, documents]);

  const exportAuditCsv = () => {
    const headers = [
      'Log ID',
      'Timestamp',
      'Document ID',
      'File Name',
      'Document Type',
      'Action',
      'Channel',
      'Status',
      'Details',
      'IP Address',
      'User Agent',
    ];
    const rows = filteredLogs.map((l) => {
      const doc = l.documentId ? docMap[l.documentId] : undefined;
      return [
        formatCsvCell(l.id),
        formatCsvCell(l.createdAt),
        formatCsvCell(l.documentId || ''),
        formatCsvCell(doc?.originalFileName || ''),
        formatCsvCell(doc?.documentType || ''),
        formatCsvCell(l.action),
        formatCsvCell(l.source),
        formatCsvCell(l.status),
        formatCsvCell(l.details || ''),
        formatCsvCell(l.ipAddress || ''),
        formatCsvCell(l.userAgent || ''),
      ];
    });

    const csv = [headers.map((h) => formatCsvCell(h)).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kuwy_ocr_audit_logs_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setActionFilter('ALL');
    setChannelFilter('ALL');
    setStatusFilter('ALL');
    setSortField('id');
    setSortOrder('desc');
    setCurrentPage(1);
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    actionFilter !== 'ALL' ||
    channelFilter !== 'ALL' ||
    statusFilter !== 'ALL';

  const renderActionBadge = (action: string) => {
    const map: Record<string, { bg: string; color: string }> = {
      DOCUMENT_UPLOADED: { bg: '#eff6ff', color: '#2563eb' },
      OCR_PROCESSING_STARTED: { bg: '#fffbeb', color: '#d97706' },
      OCR_PROCESSING_COMPLETED: { bg: '#f0fdf4', color: '#16a34a' },
      OCR_PROCESSING_FAILED: { bg: '#fef2f2', color: '#dc2626' },
      GET_OCR_RESULT: { bg: '#eef2ff', color: '#4f46e5' },
      FIELD_CORRECTIONS_SAVED: { bg: '#ecfdf5', color: '#059669' },
      DELETE_DOCUMENT: { bg: '#fef2f2', color: '#e11d48' },
    };
    const st = map[action] || { bg: '#f1f5f9', color: '#475569' };
    return (
      <span
        className="font-monospace"
        style={{
          background: st.bg,
          color: st.color,
          border: `1px solid ${st.color}25`,
          padding: '2px 7px',
          borderRadius: '5px',
          fontSize: '0.72rem',
          fontWeight: 700,
        }}
      >
        {action}
      </span>
    );
  };

  return (
    <div className="container-fluid px-lg-4 px-3 py-3">
      {/* Executive Page Header */}
      <div className="page-header-bar">
        <div className="page-title-group">
          <h4 className="page-title">Audit & Extraction Telemetry</h4>
          <span className="record-count-pill">
            {totalFiltered} / {logs.length} events
          </span>
        </div>

        <div className="d-flex align-items-center gap-2">
          <button
            className="btn btn-outline-success btn-toolbar-action bg-white"
            onClick={exportAuditCsv}
            disabled={totalFiltered === 0}
          >
            <i className="bi bi-file-earmark-spreadsheet"></i>
            <span>Export CSV</span>
          </button>

          <button className="btn btn-outline-secondary btn-toolbar-action bg-white" onClick={loadData}>
            <i className="bi bi-arrow-clockwise"></i>
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Executive KPI Cards Strip */}
      <div className="row g-3 mb-3">
        <div className="col-xl-2 col-md-4 col-6">
          <div className="kpi-card accent-blue">
            <div className="kpi-header">
              <span className="kpi-label">Audit Events</span>
              <span className="kpi-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                <i className="bi bi-journal-text"></i>
              </span>
            </div>
            <div className="kpi-body">
              <span className="kpi-value">{metrics.totalEvents}</span>
              <span className="kpi-subtext">Recorded</span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="kpi-card accent-emerald">
            <div className="kpi-header">
              <span className="kpi-label">Success Rate</span>
              <span className="kpi-icon" style={{ background: '#ecfdf5', color: '#059669' }}>
                <i className="bi bi-shield-check"></i>
              </span>
            </div>
            <div className="kpi-body">
              <span className="kpi-value" style={{ color: '#059669' }}>{metrics.successEvents}</span>
              <span className="badge bg-success-subtle text-success border border-success-subtle">
                {metrics.totalEvents ? Math.round((metrics.successEvents / metrics.totalEvents) * 100) : 100}%
              </span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="kpi-card accent-rose">
            <div className="kpi-header">
              <span className="kpi-label">Failed Events</span>
              <span className="kpi-icon" style={{ background: '#fef2f2', color: '#e11d48' }}>
                <i className="bi bi-exclamation-octagon"></i>
              </span>
            </div>
            <div className="kpi-body">
              <span className="kpi-value" style={{ color: '#e11d48' }}>{metrics.failedEvents}</span>
              <span className="kpi-subtext">Errors</span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="kpi-card accent-indigo">
            <div className="kpi-header">
              <span className="kpi-label">OCR Runs & Speed</span>
              <span className="kpi-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
                <i className="bi bi-stopwatch-fill"></i>
              </span>
            </div>
            <div className="kpi-body">
              <span className="kpi-value" style={{ color: '#4f46e5' }}>
                {metrics.avgDurationMs > 0 ? formatDuration(metrics.avgDurationMs).primary : `${metrics.totalExtractions}x`}
              </span>
              <span className="kpi-subtext" title={metrics.avgDurationMs > 0 ? formatDuration(metrics.avgDurationMs).fullLabel : ''}>
                {metrics.avgDurationMs > 0 ? `Avg Speed • ${metrics.totalExtractions}x runs` : 'Total Runs'}
              </span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="kpi-card accent-blue">
            <div className="kpi-header">
              <span className="kpi-label">REST API Channel</span>
              <span className="kpi-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                <i className="bi bi-braces"></i>
              </span>
            </div>
            <div className="kpi-body">
              <span className="kpi-value">{metrics.apiEvents}</span>
              <span className="kpi-subtext">API Logs</span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="kpi-card accent-slate">
            <div className="kpi-header">
              <span className="kpi-label">Frontend Channel</span>
              <span className="kpi-icon" style={{ background: '#f1f5f9', color: '#334155' }}>
                <i className="bi bi-window-desktop"></i>
              </span>
            </div>
            <div className="kpi-body">
              <span className="kpi-value">{metrics.webEvents}</span>
              <span className="kpi-subtext">Web Logs</span>
            </div>
          </div>
        </div>
      </div>

      {/* Unified Filter & Event Facet Surface */}
      <div className="filter-surface">
        {/* Top Row: Event Quick-Filter Chips */}
        <div className="facet-strip">
          <div className="facet-group">
            <span className="facet-group-label">
              <i className="bi bi-lightning-charge"></i> Events:
            </span>
            <button
              type="button"
              onClick={() => setActionFilter('ALL')}
              className={`facet-pill ${actionFilter === 'ALL' ? 'active' : ''}`}
            >
              <span>ALL</span>
              <span className="facet-pill-count">{logs.length}</span>
            </button>
            {Object.entries(actionCounts).map(([act, count]) => (
              <button
                key={act}
                type="button"
                onClick={() => setActionFilter(actionFilter === act ? 'ALL' : act)}
                className={`facet-pill font-monospace ${actionFilter === act ? 'active' : ''}`}
              >
                <span>{act}</span>
                <span className="facet-pill-count">{count}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Bottom Row: Search & Dropdown Filters */}
        <div className="filter-controls-row">
          <div className="row g-2 align-items-center">
            <div className="col-lg-4 col-md-6">
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-light text-muted">
                  <i className="bi bi-search"></i>
                </span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search details, #docId, file name, IP, user-agent..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button className="btn btn-outline-secondary" type="button" onClick={() => setSearchQuery('')}>
                    <i className="bi bi-x-lg"></i>
                  </button>
                )}
              </div>
            </div>

            <div className="col-lg-3 col-md-3 col-6">
              <select className="form-select form-select-sm" value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
                <option value="ALL">All Actions</option>
                {Object.keys(actionCounts).map((act) => (
                  <option key={act} value={act}>{act}</option>
                ))}
              </select>
            </div>

            <div className="col-lg-2 col-md-3 col-6">
              <select className="form-select form-select-sm" value={channelFilter} onChange={(e) => setChannelFilter(e.target.value)}>
                <option value="ALL">All Channels</option>
                <option value="FRONTEND">FRONTEND (Web UI)</option>
                <option value="API">REST_API (Programmatic)</option>
              </select>
            </div>

            <div className="col-lg-2 col-md-3 col-6">
              <select className="form-select form-select-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="ALL">All Statuses</option>
                <option value="SUCCESS">SUCCESS</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="FAILED">FAILED</option>
              </select>
            </div>

            <div className="col-lg-1 col-md-3 col-6">
              <button
                className={`btn btn-sm w-100 fw-semibold ${
                  hasActiveFilters ? 'btn-danger' : 'btn-outline-secondary'
                }`}
                onClick={resetFilters}
              >
                <i className="bi bi-arrow-counterclockwise me-1"></i>Reset
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* DataTable Card */}
      <div className="card-enterprise overflow-hidden">
        {/* DataTable Top Control Bar */}
        <div className="datatable-toolbar">
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <span className="small fw-bold text-muted">Show</span>
            <div className="entries-selector-group" role="group" aria-label="Rows per page">
              {PAGE_SIZE_OPTIONS.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setPageSize(size)}
                  className={`entries-btn ${pageSize === size ? 'active' : ''}`}
                >
                  {size}
                </button>
              ))}
            </div>
            <span className="small fw-bold text-muted">entries</span>
            <span className="text-muted small ms-2 d-none d-md-inline">
              | Showing <strong className="text-slate-900">{totalFiltered === 0 ? 0 : startIndex + 1}</strong>–
              <strong className="text-slate-900">{endIndex}</strong> of{' '}
              <strong className="text-slate-900">{totalFiltered}</strong> events
              {totalFiltered !== logs.length && ` (filtered from ${logs.length})`}
            </span>
          </div>

          <div className="d-flex align-items-center gap-2">
            <span className="small text-muted font-monospace">
              Page <strong className="text-slate-900">{safePage}</strong> / <strong>{totalPages}</strong>
            </span>
            <div className="btn-group btn-group-sm">
              <button
                className="btn btn-outline-secondary bg-white"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage(1)}
                title="First Page"
              >
                <i className="bi bi-chevron-double-left"></i>
              </button>
              <button
                className="btn btn-outline-secondary bg-white"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                title="Previous Page"
              >
                <i className="bi bi-chevron-left"></i>
              </button>
              <button
                className="btn btn-outline-secondary bg-white"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                title="Next Page"
              >
                <i className="bi bi-chevron-right"></i>
              </button>
              <button
                className="btn btn-outline-secondary bg-white"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage(totalPages)}
                title="Last Page"
              >
                <i className="bi bi-chevron-double-right"></i>
              </button>
            </div>
          </div>
        </div>

        {/* Table Body */}
        {loading ? (
          <div className="text-center py-5 text-muted">
            <div className="spinner-border spinner-border-sm text-primary me-2"></div>
            <span>Loading audit data table...</span>
          </div>
        ) : totalFiltered === 0 ? (
          <div className="text-center py-5 text-muted">
            <i className="bi bi-journal-x fs-2 d-block mb-2"></i>
            <div className="fw-bold text-slate-800">No matching audit events found</div>
            <button className="btn btn-sm btn-outline-primary mt-2" onClick={resetFilters}>
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table-enterprise">
              <thead>
                <tr>
                  <th style={{ width: '48px' }} className="text-center">#</th>
                  <th style={{ width: '75px' }} className="sortable-th" onClick={() => handleSort('id')}>
                    Log # {renderSortIcon('id')}
                  </th>
                  <th style={{ width: '165px' }} className="sortable-th" onClick={() => handleSort('createdAt')}>
                    Timestamp {renderSortIcon('createdAt')}
                  </th>
                  <th style={{ width: '85px' }} className="sortable-th" onClick={() => handleSort('documentId')}>
                    Doc ID {renderSortIcon('documentId')}
                  </th>
                  <th className="sortable-th" onClick={() => handleSort('fileName')}>
                    File Name & Type {renderSortIcon('fileName')}
                  </th>
                  <th className="sortable-th" onClick={() => handleSort('action')}>
                    Action / Event {renderSortIcon('action')}
                  </th>
                  <th className="sortable-th" onClick={() => handleSort('source')}>
                    Channel {renderSortIcon('source')}
                  </th>
                  <th className="sortable-th" onClick={() => handleSort('status')}>
                    Status {renderSortIcon('status')}
                  </th>
                  <th className="sortable-th" onClick={() => handleSort('details')}>
                    Execution Details {renderSortIcon('details')}
                  </th>
                  <th className="sortable-th" onClick={() => handleSort('ipAddress')}>
                    Client IP {renderSortIcon('ipAddress')}
                  </th>
                  <th>User Agent</th>
                </tr>
              </thead>
              <tbody>
                {paginatedLogs.map((log, idx) => {
                  const doc = log.documentId ? docMap[log.documentId] : undefined;
                  const rowNum = startIndex + idx + 1;
                  return (
                    <tr key={log.id}>
                      <td className="text-center text-muted font-monospace" style={{ fontSize: '0.73rem' }}>
                        {rowNum}
                      </td>

                      <td className="text-slate-700 font-monospace fw-semibold">#{log.id}</td>

                      <td className="text-nowrap font-monospace text-muted" style={{ fontSize: '0.75rem' }}>
                        {new Date(log.createdAt).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </td>

                      <td>
                        {log.documentId ? (
                          <button
                            className="btn btn-sm btn-light border py-0 px-2 font-monospace fw-bold text-primary"
                            style={{ fontSize: '0.75rem' }}
                            onClick={() => navigate(`/documents/${log.documentId}`)}
                            title="View Document Result"
                          >
                            #{log.documentId}
                          </button>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>

                      <td>
                        {doc ? (
                          <div>
                            <div
                              className="fw-semibold text-slate-900 text-truncate"
                              style={{ maxWidth: '170px', cursor: 'pointer' }}
                              onClick={() => navigate(`/documents/${doc.id}`)}
                              title={doc.originalFileName}
                            >
                              {doc.originalFileName}
                            </div>
                            <span className="text-muted" style={{ fontSize: '0.7rem' }}>
                              {DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted small">System / Global</span>
                        )}
                      </td>

                      <td>{renderActionBadge(log.action)}</td>

                      <td>
                        <span
                          className="badge font-monospace"
                          style={{
                            background: log.source === 'FRONTEND' ? '#ecfdf5' : '#eef2ff',
                            color: log.source === 'FRONTEND' ? '#059669' : '#4f46e5',
                            border: `1px solid ${log.source === 'FRONTEND' ? '#a7f3d0' : '#c7d2fe'}`,
                            fontSize: '0.7rem',
                          }}
                        >
                          {log.source}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`badge ${
                            log.status === 'SUCCESS'
                              ? 'bg-success-subtle text-success border border-success-subtle'
                              : log.status === 'FAILED'
                              ? 'bg-danger-subtle text-danger border border-danger-subtle'
                              : 'bg-warning-subtle text-warning-emphasis border border-warning-subtle'
                          }`}
                          style={{ fontSize: '0.7rem' }}
                        >
                          {log.status}
                        </span>
                      </td>

                      <td className="text-slate-700" style={{ maxWidth: '320px' }}>
                        <div className="d-flex align-items-center gap-2">
                          <div className="text-truncate flex-grow-1" title={log.details}>
                            {log.details}
                          </div>
                          {doc?.processingTimeMs && (log.action === 'OCR_PROCESSING_COMPLETED' || log.action === 'OCR_COMPLETED') && (
                            <span
                              className="badge font-monospace text-nowrap"
                              style={{
                                background: '#f5f3ff',
                                color: '#6d28d9',
                                border: '1px solid #ddd6fe',
                                fontSize: '0.69rem',
                                padding: '2px 6px',
                              }}
                              title={formatDuration(doc.processingTimeMs).fullLabel}
                            >
                              <i className="bi bi-stopwatch me-1"></i>
                              {formatDuration(doc.processingTimeMs).primary}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="text-muted font-monospace" style={{ fontSize: '0.74rem' }}>
                        {log.ipAddress || '-'}
                      </td>

                      <td className="text-muted" style={{ maxWidth: '140px', fontSize: '0.72rem' }}>
                        <div className="text-truncate" title={log.userAgent}>
                          {log.userAgent || '-'}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* DataTable Bottom Pagination Footer */}
        <div className="datatable-footer">
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <span className="small text-muted">
              Showing <strong className="text-slate-900">{totalFiltered === 0 ? 0 : startIndex + 1}</strong> to{' '}
              <strong className="text-slate-900">{endIndex}</strong> of{' '}
              <strong className="text-slate-900">{totalFiltered}</strong> events
            </span>
            <select
              className="form-select form-select-sm font-monospace"
              style={{ width: '125px', fontSize: '0.76rem' }}
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
            >
              {PAGE_SIZE_OPTIONS.map((sz) => (
                <option key={sz} value={sz}>
                  {sz} / page
                </option>
              ))}
            </select>
          </div>

          <nav aria-label="Audit logs pagination">
            <ul className="pagination pagination-sm mb-0">
              <li className={`page-item ${safePage <= 1 ? 'disabled' : ''}`}>
                <button className="page-link" onClick={() => setCurrentPage(1)} title="First Page">
                  « First
                </button>
              </li>
              <li className={`page-item ${safePage <= 1 ? 'disabled' : ''}`}>
                <button className="page-link" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}>
                  ‹ Prev
                </button>
              </li>

              {pageNumbers[0] > 1 && (
                <>
                  <li className="page-item">
                    <button className="page-link font-monospace" onClick={() => setCurrentPage(1)}>1</button>
                  </li>
                  {pageNumbers[0] > 2 && (
                    <li className="page-item disabled">
                      <span className="page-link">…</span>
                    </li>
                  )}
                </>
              )}

              {pageNumbers.map((num) => (
                <li key={num} className={`page-item ${safePage === num ? 'active' : ''}`}>
                  <button className="page-link font-monospace fw-semibold" onClick={() => setCurrentPage(num)}>
                    {num}
                  </button>
                </li>
              ))}

              {pageNumbers[pageNumbers.length - 1] < totalPages && (
                <>
                  {pageNumbers[pageNumbers.length - 1] < totalPages - 1 && (
                    <li className="page-item disabled">
                      <span className="page-link">…</span>
                    </li>
                  )}
                  <li className="page-item">
                    <button className="page-link font-monospace" onClick={() => setCurrentPage(totalPages)}>
                      {totalPages}
                    </button>
                  </li>
                </>
              )}

              <li className={`page-item ${safePage >= totalPages ? 'disabled' : ''}`}>
                <button className="page-link" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}>
                  Next ›
                </button>
              </li>
              <li className={`page-item ${safePage >= totalPages ? 'disabled' : ''}`}>
                <button className="page-link" onClick={() => setCurrentPage(totalPages)} title="Last Page">
                  Last »
                </button>
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </div>
  );
};
