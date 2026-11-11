import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import type { AuditLog, DocumentItem } from '../types';
import { DOCUMENT_TYPE_LABELS } from '../types';

export const AuditPage: React.FC = () => {
  const navigate = useNavigate();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [limit, setLimit] = useState(200);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [channelFilter, setChannelFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const loadData = async (fetchLimit = limit) => {
    setLoading(true);
    try {
      const [fetchedLogs, fetchedDocs] = await Promise.all([
        api.getAuditLogs(fetchLimit),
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
    loadData(limit);
  }, [limit]);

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

  // Filtered Logs
  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((l) => {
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
  }, [logs, docMap, searchQuery, actionFilter, channelFilter, statusFilter]);

  // Telemetry Aggregations
  const metrics = useMemo(() => {
    const totalEvents = logs.length;
    const successEvents = logs.filter((l) => l.status === 'SUCCESS').length;
    const failedEvents = logs.filter((l) => l.status === 'FAILED').length;
    const apiEvents = logs.filter((l) => l.source === 'REST_API' || l.source === 'API').length;
    const webEvents = logs.filter((l) => l.source === 'FRONTEND').length;
    const totalExtractions = documents.reduce((s, d) => s + (d.extractionCount || 0), 0);

    return {
      totalEvents,
      successEvents,
      failedEvents,
      apiEvents,
      webEvents,
      totalExtractions,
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
        l.id,
        l.createdAt,
        l.documentId || '',
        `"${(doc?.originalFileName || '').replace(/"/g, '""')}"`,
        doc?.documentType || '',
        l.action,
        l.source,
        l.status,
        `"${(l.details || '').replace(/"/g, '""')}"`,
        l.ipAddress || '',
        `"${(l.userAgent || '').replace(/"/g, '""')}"`,
      ];
    });

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kuwy_ocr_audit_logs_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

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
      {/* Slim Header */}
      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <div className="d-flex align-items-center gap-2">
          <h4 className="fw-bold mb-0 text-slate-900">Telemetry & Audit Logs</h4>
          <span className="badge bg-secondary-subtle text-secondary border font-monospace">
            {filteredLogs.length} / {logs.length} events
          </span>
        </div>

        <div className="d-flex align-items-center gap-2">
          <select
            className="form-select form-select-sm"
            style={{ width: '130px' }}
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
          >
            <option value={100}>Last 100 logs</option>
            <option value={200}>Last 200 logs</option>
            <option value={500}>Last 500 logs</option>
          </select>

          <button
            className="btn btn-sm btn-outline-success d-flex align-items-center gap-1"
            onClick={exportAuditCsv}
            disabled={filteredLogs.length === 0}
          >
            <i className="bi bi-file-earmark-spreadsheet"></i>
            <span>Export CSV</span>
          </button>

          <button className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1" onClick={() => loadData(limit)}>
            <i className="bi bi-arrow-clockwise"></i>
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 6 Slim KPI Cards */}
      <div className="row g-2 mb-2">
        <div className="col-xl-2 col-md-4 col-6">
          <div className="card-enterprise p-2.5 px-3">
            <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '0.68rem' }}>Audit Events</div>
            <div className="d-flex align-items-baseline justify-content-between mt-0.5">
              <span className="fs-4 fw-bolder text-slate-900">{metrics.totalEvents}</span>
              <span className="small text-muted">Recorded</span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="card-enterprise p-2.5 px-3">
            <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '0.68rem' }}>Success Rate</div>
            <div className="d-flex align-items-baseline justify-content-between mt-0.5">
              <span className="fs-4 fw-bolder text-success">{metrics.successEvents}</span>
              <span className="badge bg-success-subtle text-success">
                {metrics.totalEvents ? Math.round((metrics.successEvents / metrics.totalEvents) * 100) : 100}%
              </span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="card-enterprise p-2.5 px-3">
            <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '0.68rem' }}>Failed Events</div>
            <div className="d-flex align-items-baseline justify-content-between mt-0.5">
              <span className="fs-4 fw-bolder text-danger">{metrics.failedEvents}</span>
              <span className="small text-muted">Errors</span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="card-enterprise p-2.5 px-3">
            <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '0.68rem' }}>OCR Extractions</div>
            <div className="d-flex align-items-baseline justify-content-between mt-0.5">
              <span className="fs-4 fw-bolder text-primary">{metrics.totalExtractions}</span>
              <span className="small text-muted">Total Runs</span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="card-enterprise p-2.5 px-3">
            <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '0.68rem' }}>REST API Channel</div>
            <div className="d-flex align-items-baseline justify-content-between mt-0.5">
              <span className="fs-4 fw-bolder text-indigo-600">{metrics.apiEvents}</span>
              <span className="small text-muted">API Logs</span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="card-enterprise p-2.5 px-3">
            <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '0.68rem' }}>Frontend Channel</div>
            <div className="d-flex align-items-baseline justify-content-between mt-0.5">
              <span className="fs-4 fw-bolder text-slate-800">{metrics.webEvents}</span>
              <span className="small text-muted">Web Logs</span>
            </div>
          </div>
        </div>
      </div>

      {/* Action Quick-Filter Pills */}
      <div className="card-enterprise p-2 px-3 mb-2 d-flex align-items-center gap-1.5 flex-wrap">
        <span className="small fw-bold text-muted me-1" style={{ fontSize: '0.72rem' }}>EVENTS:</span>
        <button
          type="button"
          onClick={() => setActionFilter('ALL')}
          className={`btn btn-sm py-0.5 px-2 ${actionFilter === 'ALL' ? 'btn-dark' : 'btn-light border'}`}
          style={{ fontSize: '0.72rem', fontWeight: 600 }}
        >
          ALL ({logs.length})
        </button>
        {Object.entries(actionCounts).map(([act, count]) => (
          <button
            key={act}
            type="button"
            onClick={() => setActionFilter(actionFilter === act ? 'ALL' : act)}
            className={`btn btn-sm py-0.5 px-2 font-monospace ${actionFilter === act ? 'btn-primary' : 'btn-light border'}`}
            style={{ fontSize: '0.71rem', fontWeight: 600 }}
          >
            {act} ({count})
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="card-enterprise p-2.5 mb-3">
        <div className="row g-2 align-items-center">
          <div className="col-lg-4 col-md-6">
            <div className="input-group input-group-sm">
              <span className="input-group-text bg-white text-muted"><i className="bi bi-search"></i></span>
              <input
                type="text"
                className="form-control"
                placeholder="Search details, #docId, file name, IP, user-agent..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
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
              className="btn btn-sm btn-outline-secondary w-100"
              onClick={() => {
                setSearchQuery('');
                setActionFilter('ALL');
                setChannelFilter('ALL');
                setStatusFilter('ALL');
              }}
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Audit Table */}
      <div className="card-enterprise overflow-hidden">
        {loading ? (
          <div className="text-center py-5 text-muted">
            <div className="spinner-border spinner-border-sm text-primary me-2"></div>
            <span>Loading audit trail...</span>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="text-center py-5 text-muted">No matching audit events found.</div>
        ) : (
          <div className="table-responsive">
            <table className="table-enterprise" style={{ fontSize: '0.82rem' }}>
              <thead>
                <tr>
                  <th style={{ width: '65px' }}>Log #</th>
                  <th style={{ width: '165px' }}>Timestamp</th>
                  <th style={{ width: '80px' }}>Doc ID</th>
                  <th>File Name & Type</th>
                  <th>Action / Event</th>
                  <th>Channel</th>
                  <th>Status</th>
                  <th>Execution Details</th>
                  <th>Client IP</th>
                  <th>User Agent</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log) => {
                  const doc = log.documentId ? docMap[log.documentId] : undefined;
                  return (
                    <tr key={log.id}>
                      <td className="text-muted font-monospace fw-semibold">#{log.id}</td>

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

                      <td className="text-slate-700" style={{ maxWidth: '280px' }}>
                        <div className="text-truncate" title={log.details}>
                          {log.details}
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
      </div>
    </div>
  );
};
