import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import type { AuditLog, DocumentItem } from '../types';

export const AuditPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      const [fetchedLogs, fetchedDocs] = await Promise.all([
        api.getAuditLogs(100),
        api.listDocuments()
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

  const totalExtractions = documents.reduce((sum, d) => sum + (d.extractionCount || 0), 0);
  const totalApiHits = documents.reduce((sum, d) => sum + (d.apiAccessCount || 0), 0);
  const totalFrontendHits = documents.reduce((sum, d) => sum + (d.frontendAccessCount || 0), 0);
  const completedDocs = documents.filter((d) => d.status === 'COMPLETED').length;

  return (
    <div className="container-fluid px-lg-5 px-3 py-4">
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
        <div>
          <h2 className="fw-bolder mb-1 text-slate-900">System Telemetry & Audit Logs</h2>
          <p className="text-muted small mb-0">
            Real-time access metrics, extraction audit records, and security logs stored in MySQL.
          </p>
        </div>
        <button
          className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-1.5"
          onClick={loadData}
        >
          <i className="bi bi-arrow-clockwise"></i> Refresh Telemetry
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="row g-3 mb-4">
        <div className="col-xl-3 col-sm-6">
          <div className="metric-card">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-muted small text-uppercase fw-bold">Total Documents</span>
              <div className="metric-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                <i className="bi bi-files"></i>
              </div>
            </div>
            <div className="fs-3 fw-bolder text-slate-900">{documents.length}</div>
            <div className="text-muted small mt-1">{completedDocs} active & extracted</div>
          </div>
        </div>

        <div className="col-xl-3 col-sm-6">
          <div className="metric-card">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-muted small text-uppercase fw-bold">Total Extractions</span>
              <div className="metric-icon" style={{ background: '#f0fdf4', color: '#16a34a' }}>
                <i className="bi bi-cpu"></i>
              </div>
            </div>
            <div className="fs-3 fw-bolder text-slate-900">{totalExtractions}</div>
            <div className="text-muted small mt-1">Full OCR pipeline runs</div>
          </div>
        </div>

        <div className="col-xl-3 col-sm-6">
          <div className="metric-card">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-muted small text-uppercase fw-bold">REST API Hits</span>
              <div className="metric-icon" style={{ background: '#eef2ff', color: '#6366f1' }}>
                <i className="bi bi-terminal"></i>
              </div>
            </div>
            <div className="fs-3 fw-bolder text-slate-900">{totalApiHits}</div>
            <div className="text-muted small mt-1">External / programmatic calls</div>
          </div>
        </div>

        <div className="col-xl-3 col-sm-6">
          <div className="metric-card">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-muted small text-uppercase fw-bold">Frontend Web Hits</span>
              <div className="metric-icon" style={{ background: '#fffbeb', color: '#d97706' }}>
                <i className="bi bi-window-fullscreen"></i>
              </div>
            </div>
            <div className="fs-3 fw-bolder text-slate-900">{totalFrontendHits}</div>
            <div className="text-muted small mt-1">Interactive user accesses</div>
          </div>
        </div>
      </div>

      {/* Audit Log Table Card */}
      <div className="card-enterprise overflow-hidden">
        <div className="card-enterprise-header d-flex justify-content-between align-items-center">
          <h5 className="fw-bold mb-0 text-slate-900">
            <i className="bi bi-clock-history text-primary me-2"></i>
            Global Access & Extraction Timeline
          </h5>
          <span className="badge bg-light text-dark border">Last {logs.length} events</span>
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
            <div className="mt-2 text-muted fw-semibold">Loading audit logs...</div>
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-5 text-muted">No audit logs recorded yet.</div>
        ) : (
          <div className="table-responsive">
            <table className="table-enterprise">
              <thead>
                <tr>
                  <th style={{ width: '60px' }}>#</th>
                  <th>Timestamp</th>
                  <th>Document ID</th>
                  <th>Action</th>
                  <th>Channel</th>
                  <th>Status</th>
                  <th>Details</th>
                  <th>Client IP</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="text-muted font-monospace">{log.id}</td>
                    <td className="text-nowrap small text-muted">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td>
                      {log.documentId ? (
                        <span className="badge bg-light text-dark border font-monospace">
                          #{log.documentId}
                        </span>
                      ) : (
                        <span className="text-muted">-</span>
                      )}
                    </td>
                    <td>
                      <code className="text-primary fw-semibold">{log.action}</code>
                    </td>
                    <td>
                      <span
                        className="badge"
                        style={{
                          background: log.source === 'REST_API' ? '#eef2ff' : '#f0fdf4',
                          color: log.source === 'REST_API' ? '#4f46e5' : '#15803d',
                          border: `1px solid ${log.source === 'REST_API' ? '#c7d2fe' : '#bbf7d0'}`
                        }}
                      >
                        {log.source}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${log.status === 'SUCCESS' ? 'bg-success' : log.status === 'FAILED' ? 'bg-danger' : 'bg-warning text-dark'}`}>
                        {log.status}
                      </span>
                    </td>
                    <td className="small text-slate-700">{log.details}</td>
                    <td className="text-muted font-monospace small">{log.ipAddress}</td>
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
