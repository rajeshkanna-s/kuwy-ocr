import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import type { AdminUserItem, ApiKeyItem, AdminMetricsResponse } from '../types';

export const AdminUsersPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'users' | 'apikeys' | 'metrics'>('users');
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [metrics, setMetrics] = useState<AdminMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [banner, setBanner] = useState<{ type: 'success' | 'danger' | 'info'; text: string } | null>(null);

  const toast = {
    success: (text: string) => setBanner({ type: 'success', text }),
    error: (text: string) => setBanner({ type: 'danger', text }),
    warning: (text: string) => setBanner({ type: 'info', text }),
    info: (text: string) => setBanner({ type: 'info', text }),
  };

  // Create API Key Form
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyWebhookUrl, setNewKeyWebhookUrl] = useState('');
  const [newKeyExpiresDays, setNewKeyExpiresDays] = useState<number>(90);
  const [creatingKey, setCreatingKey] = useState(false);
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<ApiKeyItem | null>(null);

  // Retention Purge
  const [retentionDays, setRetentionDays] = useState<number>(30);
  const [purging, setPurging] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [uList, kList, mData] = await Promise.all([
        api.listAdminUsers(),
        api.listApiKeys(),
        api.getAdminMetrics()
      ]);
      setUsers(uList);
      setApiKeys(kList);
      setMetrics(mData);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to load Admin Governance data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleToggleUserActive = async (u: AdminUserItem) => {
    try {
      await api.toggleAdminUserStatus(u.id, !u.isActive);
      toast.success(`Account ${u.email} ${!u.isActive ? 'activated' : 'suspended & sessions revoked'}.`);
      loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update user status.');
    }
  };

  const handleChangeRole = async (u: AdminUserItem, nextRole: string) => {
    try {
      await api.updateAdminUserRole(u.id, nextRole);
      toast.success(`Updated ${u.email} role to ${nextRole}`);
      loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update user role.');
    }
  };

  const handleRevokeSessions = async (u: AdminUserItem) => {
    try {
      const res = await api.revokeAdminUserSessions(u.id);
      toast.info(res.message);
      loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to revoke sessions.');
    }
  };

  const handleCreateApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) {
      toast.warning('Enter a descriptive service name for the API key.');
      return;
    }
    setCreatingKey(true);
    try {
      const created = await api.createApiKey({
        keyName: newKeyName.trim(),
        scopes: 'OCR_READ,OCR_WRITE,PDF_TOOLS',
        webhookUrl: newKeyWebhookUrl.trim() || undefined,
        expiresInDays: newKeyExpiresDays
      });
      setNewlyCreatedKey(created);
      setNewKeyName('');
      setNewKeyWebhookUrl('');
      toast.success('Machine-to-Machine API Key generated! Copy the raw key now.');
      loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not create API key.');
    } finally {
      setCreatingKey(false);
    }
  };

  const handleRevokeApiKey = async (keyId: number) => {
    try {
      await api.revokeApiKey(keyId);
      toast.info('API key revoked immediately.');
      loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not revoke API key.');
    }
  };

  const handlePurgeExpiredFiles = async () => {
    setPurging(true);
    try {
      const res = await api.triggerRetentionPurge(retentionDays);
      toast.success(res.message);
      loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Retention purge failed.');
    } finally {
      setPurging(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.role.toLowerCase().includes(q);
  });

  return (
    <div className="container-xl py-4">
      {/* Header */}
      <div className="bg-white rounded-4 border border-slate-200 p-4 mb-4 shadow-xs">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div>
            <span className="badge bg-danger text-white rounded-pill px-3 py-1 fw-bold mb-1">
              <i className="bi bi-shield-lock-fill me-1"></i> Enterprise Governance Console
            </span>
            <h1 className="h4 fw-bold text-slate-900 mb-1">
              Admin Users, M2M API Keys & DPDP Compliance Metrics
            </h1>
            <p className="text-muted small mb-0">
              Manage @kuwy.in staff accounts, force-revoke JWT sessions, issue scoped M2M API keys with HMAC webhooks, and enforce DPDP data retention TTLs.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm rounded-pill px-3 fw-semibold"
            onClick={loadAll}
            disabled={loading}
          >
            <i className="bi bi-arrow-clockwise me-1"></i> Refresh Console
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="d-flex flex-wrap gap-2 mt-3 pt-3 border-top">
          <button
            type="button"
            className={`btn btn-sm rounded-pill px-3 py-2 fw-bold ${
              activeTab === 'users' ? 'btn-danger' : 'btn-outline-secondary'
            }`}
            onClick={() => setActiveTab('users')}
          >
            <i className="bi bi-people-fill me-2"></i>
            @kuwy.in Users & Sessions ({users.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm rounded-pill px-3 py-2 fw-bold ${
              activeTab === 'apikeys' ? 'btn-danger' : 'btn-outline-secondary'
            }`}
            onClick={() => setActiveTab('apikeys')}
          >
            <i className="bi bi-key-fill me-2"></i>
            M2M Service API Keys & Webhooks ({apiKeys.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm rounded-pill px-3 py-2 fw-bold ${
              activeTab === 'metrics' ? 'btn-danger' : 'btn-outline-secondary'
            }`}
            onClick={() => setActiveTab('metrics')}
          >
            <i className="bi bi-bar-chart-line-fill me-2"></i>
            Operations Analytics & DPDP Retention Purge
          </button>
        </div>
      </div>

      {banner && (
        <div className={`alert alert-${banner.type} alert-dismissible py-2 px-3 small rounded-3 mb-3`}>
          {banner.text}
          <button type="button" className="btn-close py-2" onClick={() => setBanner(null)}></button>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-4 border p-5 text-center">
          <div className="spinner-border text-danger mb-2" role="status"></div>
          <p className="text-muted small mb-0">Loading governance console...</p>
        </div>
      ) : activeTab === 'users' ? (
        <div className="bg-white rounded-4 border p-4 shadow-xs">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
            <h5 className="fw-bold text-slate-900 mb-0">Registered @kuwy.in Accounts</h5>
            <div style={{ minWidth: 260 }}>
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Search user name, email, or role..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="bg-light small text-uppercase text-muted">
                <tr>
                  <th>User</th>
                  <th>Email OTP Status</th>
                  <th>Role</th>
                  <th>Account Status</th>
                  <th>Active JWT Sessions</th>
                  <th className="text-end">Governance Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="fw-bold text-slate-900">{u.name}</div>
                      <div className="small text-muted font-monospace">{u.email}</div>
                    </td>
                    <td>
                      {u.emailVerified ? (
                        <span className="badge bg-success-subtle text-success rounded-pill">
                          <i className="bi bi-patch-check-fill me-1"></i> Verified
                        </span>
                      ) : (
                        <div>
                          <span className="badge bg-warning-subtle text-warning-emphasis rounded-pill">
                            Pending OTP
                          </span>
                          {u.devOtpHint && (
                            <span className="d-block small font-monospace text-danger mt-1">
                              OTP Code: <strong>{u.devOtpHint}</strong>
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td>
                      <select
                        className="form-select form-select-sm fw-semibold"
                        style={{ width: 145 }}
                        value={u.role}
                        onChange={(e) => handleChangeRole(u, e.target.value)}
                      >
                        <option value="ROLE_USER">ROLE_USER</option>
                        <option value="ROLE_ADMIN">ROLE_ADMIN</option>
                      </select>
                    </td>
                    <td>
                      <span
                        className={`badge rounded-pill ${
                          u.isActive ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'
                        }`}
                      >
                        {u.isActive ? 'ACTIVE' : 'SUSPENDED'}
                      </span>
                    </td>
                    <td>
                      <span className="badge bg-slate-100 text-slate-800 border fw-bold">
                        {u.activeSessions ?? (u as any).activeSessionCount ?? 0} session(s)
                      </span>
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex gap-2">
                        <button
                          type="button"
                          className={`btn btn-sm rounded-pill px-3 fw-semibold ${
                            u.isActive ? 'btn-outline-danger' : 'btn-outline-success'
                          }`}
                          onClick={() => handleToggleUserActive(u)}
                        >
                          {u.isActive ? 'Suspend' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-dark rounded-pill px-3 fw-semibold"
                          disabled={(u.activeSessions ?? (u as any).activeSessionCount ?? 0) === 0}
                          onClick={() => handleRevokeSessions(u)}
                          title="Force revoke all active JWT tokens for this user"
                        >
                          <i className="bi bi-box-arrow-right me-1"></i> Revoke JWTs
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'apikeys' ? (
        <div className="row g-4">
          <div className="col-12 col-lg-4">
            <div className="bg-white rounded-4 border p-4 shadow-xs">
              <h5 className="fw-bold text-slate-900 mb-1">Issue New Service API Key</h5>
              <p className="text-muted small mb-3">
                Generate a scoped <code>kwy_live_...</code> key for external Kuwy backend microservices. Supports optional HMAC-SHA256 webhook callbacks.
              </p>
              <form onSubmit={handleCreateApiKey}>
                <div className="mb-3">
                  <label className="form-label small fw-bold">Service / Integration Name</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="e.g. Kuwy LOS Loan Origination Service"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    required
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label small fw-bold">Default Webhook Callback URL (Optional)</label>
                  <input
                    type="url"
                    className="form-control form-control-sm"
                    placeholder="https://los.kuwy.in/webhooks/ocr-complete"
                    value={newKeyWebhookUrl}
                    onChange={(e) => setNewKeyWebhookUrl(e.target.value)}
                  />
                  <div className="form-text" style={{ fontSize: '0.72rem' }}>
                    Receives signed <code>X-Kuwy-Signature-256</code> POST payload when async OCR finishes.
                  </div>
                </div>
                <div className="mb-3">
                  <label className="form-label small fw-bold">Key Expiry</label>
                  <select
                    className="form-select form-select-sm"
                    value={newKeyExpiresDays}
                    onChange={(e) => setNewKeyExpiresDays(Number(e.target.value))}
                  >
                    <option value={30}>30 Days</option>
                    <option value={90}>90 Days</option>
                    <option value={365}>1 Year (365 Days)</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="btn btn-danger w-100 rounded-pill fw-bold btn-sm py-2"
                  disabled={creatingKey}
                >
                  {creatingKey ? 'Generating...' : 'Generate M2M API Key'}
                </button>
              </form>
            </div>
          </div>

          <div className="col-12 col-lg-8">
            {newlyCreatedKey?.rawApiKey && (
              <div className="alert alert-success border-success rounded-4 p-3 mb-3">
                <div className="d-flex align-items-center justify-content-between mb-1">
                  <strong className="text-success-emphasis">
                    <i className="bi bi-key-fill me-1.5"></i>
                    New API Key Generated — Copy Now (Shown Only Once!)
                  </strong>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setNewlyCreatedKey(null)}
                  ></button>
                </div>
                <div className="bg-white border rounded-3 p-2 font-monospace small d-flex align-items-center justify-content-between gap-2 mb-2">
                  <span className="text-break fw-bold text-dark">{newlyCreatedKey.rawApiKey}</span>
                  <button
                    type="button"
                    className="btn btn-sm btn-dark rounded-pill px-3 flex-shrink-0"
                    onClick={() => {
                      navigator.clipboard.writeText(newlyCreatedKey.rawApiKey || '');
                      toast.success('Copied API Key to clipboard!');
                    }}
                  >
                    Copy Key
                  </button>
                </div>
                <div className="small text-muted">
                  Send in header: <code>X-API-Key: {newlyCreatedKey.rawApiKey}</code> &bull; Webhook HMAC Secret:{' '}
                  <code>{newlyCreatedKey.webhookSecret}</code>
                </div>
              </div>
            )}

            <div className="bg-white rounded-4 border p-4 shadow-xs">
              <h5 className="fw-bold text-slate-900 mb-3">Issued Machine-to-Machine API Keys</h5>
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="bg-light small text-uppercase text-muted">
                    <tr>
                      <th>Key Name & Prefix</th>
                      <th>Owner</th>
                      <th>Webhook & HMAC Secret</th>
                      <th>Usage</th>
                      <th>Status</th>
                      <th className="text-end">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {apiKeys.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-4 text-muted small">
                          No Machine-to-Machine API keys created yet.
                        </td>
                      </tr>
                    ) : (
                      apiKeys.map((k) => (
                        <tr key={k.id}>
                          <td>
                            <div className="fw-bold text-slate-900">{k.keyName}</div>
                            <code className="small text-primary">{k.keyPrefix}••••••••</code>
                          </td>
                          <td className="small text-muted">{k.ownerEmail}</td>
                          <td className="small">
                            {k.webhookUrl ? (
                              <div>
                                <div className="text-truncate" style={{ maxWidth: 200 }} title={k.webhookUrl}>
                                  {k.webhookUrl}
                                </div>
                                <span className="text-muted font-monospace" style={{ fontSize: '0.7rem' }}>
                                  Secret: {k.webhookSecret?.slice(0, 14)}...
                                </span>
                              </div>
                            ) : (
                              <span className="text-muted">Per-request webhookUrl</span>
                            )}
                          </td>
                          <td>
                            <span className="badge bg-slate-100 text-dark border">{k.usageCount} calls</span>
                          </td>
                          <td>
                            <span
                              className={`badge rounded-pill ${
                                k.isActive ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'
                              }`}
                            >
                              {k.isActive ? 'ACTIVE' : 'REVOKED'}
                            </span>
                          </td>
                          <td className="text-end">
                            {k.isActive && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger rounded-pill px-2.5"
                                onClick={() => handleRevokeApiKey(k.id)}
                              >
                                Revoke
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : (
        metrics && (() => {
          const rawAny = metrics as any;
          const totalDocs = Number(metrics.totalDocuments ?? rawAny.totalOcrDocuments ?? 0) || 0;
          const completedDocs = Number(metrics.completedDocuments ?? 0) || 0;
          const successRate = Number(
            metrics.ocrSuccessRatePercent ?? (totalDocs > 0 ? Math.round((completedDocs * 1000) / totalDocs) / 10 : 100)
          );
          const safeSuccessRate = Number.isFinite(successRate) ? successRate : 100;

          const latencyMs = Number(metrics.avgOcrLatencyMs ?? rawAny.averageProcessingTimeMs ?? 0);
          const safeLatencySec = Number.isFinite(latencyMs) && latencyMs >= 0 ? (latencyMs / 1000).toFixed(2) : '0.00';

          const avgConf = Number(metrics.avgOcrConfidence ?? rawAny.averageConfidencePercent ?? 0);
          const safeConfidence = Number.isFinite(avgConf) ? avgConf.toFixed(1) : '0.0';

          const totalPdf = Number(metrics.totalPdfJobs ?? 0) || 0;
          const completedPdf = Number(metrics.completedPdfJobs ?? 0) || 0;

          const storageBytes = Number(metrics.storageFootprintBytes ?? rawAny.storageBytes ?? 0) || 0;
          const formattedStorage =
            metrics.storageFootprintFormatted ||
            (storageBytes >= 1024 * 1024
              ? `${(storageBytes / (1024 * 1024)).toFixed(2)} MB`
              : `${(storageBytes / 1024).toFixed(1)} KB`);

          const lowConfCount = Number(metrics.lowConfidenceDocsCount ?? rawAny.lowConfidenceDocumentCount ?? 0) || 0;
          const topTools = Array.isArray(metrics.topPdfTools) ? metrics.topPdfTools : [];

          return (
            <div className="row g-4">
              {/* KPI Cards */}
              <div className="col-6 col-md-3">
                <div className="bg-white rounded-4 border p-4 shadow-xs h-100">
                  <span className="small text-muted d-block mb-1">OCR Success Rate</span>
                  <div className="h3 fw-bold text-success mb-0">{safeSuccessRate}%</div>
                  <span className="small text-muted">
                    {completedDocs} / {totalDocs} documents
                  </span>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="bg-white rounded-4 border p-4 shadow-xs h-100">
                  <span className="small text-muted d-block mb-1">Average OCR Latency</span>
                  <div className="h3 fw-bold text-primary mb-0">{safeLatencySec}s</div>
                  <span className="small text-muted">Avg Confidence: {safeConfidence}%</span>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="bg-white rounded-4 border p-4 shadow-xs h-100">
                  <span className="small text-muted d-block mb-1">PDF Suite Jobs</span>
                  <div className="h3 fw-bold text-slate-900 mb-0">{totalPdf}</div>
                  <span className="small text-muted">{completedPdf} completed</span>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="bg-white rounded-4 border p-4 shadow-xs h-100">
                  <span className="small text-muted d-block mb-1">KYC &amp; PDF Storage Footprint</span>
                  <div className="h3 fw-bold text-danger mb-0">{formattedStorage}</div>
                  <span className="small text-muted">
                    Low-conf scans (&lt;70%): {lowConfCount}
                  </span>
                </div>
              </div>

              {/* Top PDF Tools & DPDP Auto-Purge */}
              <div className="col-12 col-lg-6">
                <div className="bg-white rounded-4 border p-4 shadow-xs h-100">
                  <h5 className="fw-bold text-slate-900 mb-3">Top PDF Utility Tools by Volume</h5>
                  {topTools.length === 0 ? (
                    <p className="text-muted small mb-0">No PDF jobs recorded yet.</p>
                  ) : (
                    <div className="d-flex flex-column gap-2">
                      {topTools.map((t: any) => (
                        <div
                          key={t.toolName}
                          className="d-flex align-items-center justify-content-between p-2 px-3 rounded-3 bg-light border"
                        >
                          <span className="fw-semibold small text-slate-800">{t.toolName}</span>
                          <span className="badge bg-danger rounded-pill">{t.count ?? t.jobCount ?? 0} jobs</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="col-12 col-lg-6">
                <div className="bg-white rounded-4 border p-4 shadow-xs h-100">
                  <div className="d-flex align-items-center gap-2 mb-2">
                    <span className="badge bg-warning-subtle text-warning-emphasis rounded-pill px-3 py-1 fw-bold">
                      DPDP Act Compliance
                    </span>
                  </div>
                  <h5 className="fw-bold text-slate-900 mb-1">Data Retention &amp; KYC File Auto-Purge</h5>
                  <p className="text-muted small mb-3">
                    Permanently purge stored KYC document binaries and OCR records older than your retention window to comply with India DPDP storage-limitation mandates.
                  </p>
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <select
                      className="form-select form-select-sm fw-semibold"
                      style={{ width: 200 }}
                      value={retentionDays}
                      onChange={(e) => setRetentionDays(Number(e.target.value))}
                    >
                      <option value={7}>Older than 7 Days</option>
                      <option value={15}>Older than 15 Days</option>
                      <option value={30}>Older than 30 Days (Default)</option>
                      <option value={60}>Older than 60 Days</option>
                      <option value={90}>Older than 90 Days</option>
                    </select>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm rounded-pill px-3 py-2 fw-bold"
                      onClick={handlePurgeExpiredFiles}
                      disabled={purging}
                    >
                      {purging ? 'Purging...' : 'Execute DPDP Retention Purge Now'}
                    </button>
                  </div>

                  {/* Outbox / SMTP Status */}
                  <div className="mt-4 pt-3 border-top">
                    <div className="d-flex align-items-center justify-content-between mb-2">
                      <span className="small fw-bold text-slate-800">Email / OTP Notification Outbox</span>
                      <span
                        className={`badge rounded-pill ${
                          (metrics.smtpEnabled ?? rawAny.smtpConfigured)
                            ? 'bg-success-subtle text-success'
                            : 'bg-info-subtle text-info-emphasis'
                        }`}
                      >
                        {(metrics.smtpEnabled ?? rawAny.smtpConfigured)
                          ? 'Live SMTP Enabled'
                          : 'Local Dev Outbox Active (Awaiting SMTP Credentials)'}
                      </span>
                    </div>
                    {metrics.recentOutboxLogs && metrics.recentOutboxLogs.length > 0 ? (
                      <div className="small bg-light rounded-3 border p-2" style={{ maxHeight: 150, overflowY: 'auto' }}>
                        {metrics.recentOutboxLogs.slice(0, 5).map((entry, idx) => (
                          <div key={idx} className="border-bottom py-1">
                            <strong>{entry.recipient}</strong> &mdash; {entry.subject}{' '}
                            <code className="text-danger fw-bold">[{entry.otpOrCode}]</code>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted small mb-0">No OTP or password reset emails dispatched in this session yet.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()
      )}
    </div>
  );
};
