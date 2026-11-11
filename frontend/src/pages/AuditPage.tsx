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

  // Compute metrics
  const totalExtractions = documents.reduce((sum, d) => sum + (d.extractionCount || 0), 0);
  const totalApiHits = documents.reduce((sum, d) => sum + (d.apiAccessCount || 0), 0);
  const totalFrontendHits = documents.reduce((sum, d) => sum + (d.frontendAccessCount || 0), 0);
  const completedDocs = documents.filter((d) => d.status === 'COMPLETED').length;

  return (
    <div className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="fw-bold mb-1">System Audit & Usage Analytics</h2>
          <p className="text-muted small mb-0">
            Monitor document extraction counts, API vs. Frontend interaction statistics, and security logs.
          </p>
        </div>
        <button className="btn btn-sm btn-outline-primary" onClick={loadData}>
          <i className="bi bi-arrow-clockwise me-1"></i> Refresh
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="row g-3 mb-4">
        <div className="col-md-3">
          <div className="card card-custom p-3">
            <div className="d-flex align-items-center gap-3">
              <div className="p-3 bg-primary bg-opacity-10 text-primary rounded-circle">
                <i className="bi bi-file-earmark-check fs-3"></i>
              </div>
              <div>
                <div className="text-muted small">Total Documents</div>
                <div className="fs-3 fw-bold">{documents.length}</div>
                <div className="text-success small">{completedDocs} completed</div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card card-custom p-3">
            <div className="d-flex align-items-center gap-3">
              <div className="p-3 bg-success bg-opacity-10 text-success rounded-circle">
                <i className="bi bi-cpu fs-3"></i>
              </div>
              <div>
                <div className="text-muted small">Total Extractions</div>
                <div className="fs-3 fw-bold">{totalExtractions}</div>
                <div className="text-muted small">Completed runs</div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card card-custom p-3">
            <div className="d-flex align-items-center gap-3">
              <div className="p-3 bg-info bg-opacity-10 text-info rounded-circle">
                <i className="bi bi-terminal fs-3"></i>
              </div>
              <div>
                <div className="text-muted small">REST API Calls</div>
                <div className="fs-3 fw-bold">{totalApiHits}</div>
                <div className="text-muted small">External / CLI clients</div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card card-custom p-3">
            <div className="d-flex align-items-center gap-3">
              <div className="p-3 bg-warning bg-opacity-10 text-warning rounded-circle">
                <i className="bi bi-browser-chrome fs-3"></i>
              </div>
              <div>
                <div className="text-muted small">Frontend Hits</div>
                <div className="fs-3 fw-bold">{totalFrontendHits}</div>
                <div className="text-muted small">Web app interactions</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="card card-custom p-4">
        <h5 className="fw-semibold mb-3">Global Audit Trail</h5>
        {loading ? (
          <div className="text-center py-4">
            <div className="spinner-border text-primary" role="status"></div>
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-4 text-muted">No audit logs recorded yet.</div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle small mb-0">
              <thead className="table-light">
                <tr>
                  <th style={{ width: '60px' }}>#</th>
                  <th>Timestamp</th>
                  <th>Document</th>
                  <th>Action</th>
                  <th>Source</th>
                  <th>Status</th>
                  <th>Details</th>
                  <th>IP Address</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="text-muted">{log.id}</td>
                    <td className="text-nowrap">{new Date(log.createdAt).toLocaleString()}</td>
                    <td>{log.documentId ? `#${log.documentId}` : '-'}</td>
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
                    <td className="text-muted font-monospace">{log.ipAddress}</td>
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
