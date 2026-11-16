import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, getStoredUser } from '../services/api';
import type { DocumentItem, PdfJobResponse, KycPacketCheckResponse } from '../types';

export const MyDocumentsPage: React.FC = () => {
  const navigate = useNavigate();
  const currentUser = getStoredUser();

  const [activeTab, setActiveTab] = useState<'ocr' | 'pdf'>('ocr');
  const [ocrDocs, setOcrDocs] = useState<DocumentItem[]>([]);
  const [pdfJobs, setPdfJobs] = useState<PdfJobResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [banner, setBanner] = useState<{ type: 'success' | 'danger' | 'warning'; text: string } | null>(null);

  const toast = {
    success: (text: string) => setBanner({ type: 'success', text }),
    error: (text: string) => setBanner({ type: 'danger', text }),
    warning: (text: string) => setBanner({ type: 'warning', text }),
  };

  // Multi-Document KYC Packet Cross-Check selection
  const [selectedDocIds, setSelectedDocIds] = useState<number[]>([]);
  const [checkingPacket, setCheckingPacket] = useState(false);
  const [packetReport, setPacketReport] = useState<KycPacketCheckResponse | null>(null);

  const loadMyData = async () => {
    setLoading(true);
    try {
      const [docs, jobs] = await Promise.all([
        api.listMyDocuments(),
        api.getMyPdfJobHistory(40).catch(() => [])
      ]);
      setOcrDocs(docs);
      setPdfJobs(jobs);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load your recent uploads.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMyData();
  }, []);

  const toggleSelectDoc = (id: number) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleRunPacketCrossCheck = async () => {
    if (selectedDocIds.length < 2) {
      toast.warning('Select at least 2 completed KYC documents to cross-check.');
      return;
    }
    setCheckingPacket(true);
    try {
      const res = await api.checkKycPacket(selectedDocIds);
      setPacketReport(res);
      toast.success(`KYC Packet Cross-Check completed (${res.overallStatus})`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to run KYC packet cross-check.');
    } finally {
      setCheckingPacket(false);
    }
  };

  const filteredOcrDocs = ocrDocs.filter((doc) => {
    if (statusFilter !== 'ALL' && doc.status !== statusFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      doc.originalFileName.toLowerCase().includes(q) ||
      (doc.documentType || '').toLowerCase().includes(q) ||
      String(doc.id).includes(q)
    );
  });

  const filteredPdfJobs = pdfJobs.filter((job) => {
    if (statusFilter !== 'ALL' && job.status !== statusFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (job.toolDisplayName || job.toolName).toLowerCase().includes(q) ||
      (job.outputFileName || '').toLowerCase().includes(q) ||
      job.jobId.toLowerCase().includes(q)
    );
  });

  return (
    <div className="container-xl py-4">
      {/* Page Header */}
      <div className="bg-white rounded-4 border border-slate-200 p-4 mb-4 shadow-xs">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div>
            <div className="d-flex align-items-center gap-2 mb-1">
              <span className="badge bg-danger-subtle text-danger border border-danger-subtle rounded-pill px-2.5 py-1 fw-bold">
                <i className="bi bi-person-lock me-1"></i> Personal Workspace
              </span>
              {currentUser && (
                <span className="small text-muted font-monospace">{currentUser.email}</span>
              )}
            </div>
            <h1 className="h4 fw-bold text-slate-900 mb-1">My Recent Uploads & PDF Jobs</h1>
            <p className="text-muted small mb-0">
              Private history of your uploaded KYC OCR documents and processed PDF files. Only you can view these items here.
            </p>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm rounded-pill px-3 fw-semibold"
              onClick={loadMyData}
              disabled={loading}
            >
              <i className="bi bi-arrow-clockwise me-1"></i> Refresh
            </button>
            <Link to="/ocr" className="btn btn-danger btn-sm rounded-pill px-3 fw-bold">
              <i className="bi bi-cloud-arrow-up me-1"></i> New OCR Upload
            </Link>
            <Link to="/pdf-tools" className="btn btn-dark btn-sm rounded-pill px-3 fw-bold">
              <i className="bi bi-file-earmark-pdf me-1"></i> PDF Tools
            </Link>
          </div>
        </div>
      </div>

      {/* Filter & Tab Bar */}
      <div className="bg-white rounded-4 border border-slate-200 p-3 mb-4 shadow-xs">
        <div className="row g-3 align-items-center">
          <div className="col-12 col-md-5">
            <div className="btn-group w-100" role="group">
              <button
                type="button"
                className={`btn btn-sm fw-bold py-2 ${activeTab === 'ocr' ? 'btn-danger' : 'btn-outline-secondary'}`}
                onClick={() => setActiveTab('ocr')}
              >
                <i className="bi bi-file-earmark-person me-1.5"></i>
                My OCR Scans ({ocrDocs.length})
              </button>
              <button
                type="button"
                className={`btn btn-sm fw-bold py-2 ${activeTab === 'pdf' ? 'btn-danger' : 'btn-outline-secondary'}`}
                onClick={() => setActiveTab('pdf')}
              >
                <i className="bi bi-file-earmark-pdf me-1.5"></i>
                My PDF Tool Jobs ({pdfJobs.length})
              </button>
            </div>
          </div>

          <div className="col-12 col-sm-7 col-md-4">
            <div className="input-group input-group-sm">
              <span className="input-group-text bg-light border-end-0">
                <i className="bi bi-search text-muted"></i>
              </span>
              <input
                type="text"
                className="form-control border-start-0"
                placeholder="Search by file name, type, or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="col-12 col-sm-5 col-md-3">
            <select
              className="form-select form-select-sm fw-semibold"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="COMPLETED">Completed</option>
              <option value="PROCESSING">Processing</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>
        </div>

        {/* Multi-Doc KYC Packet Bar */}
        {activeTab === 'ocr' && selectedDocIds.length > 0 && (
          <div className="mt-3 pt-3 border-top d-flex flex-wrap align-items-center justify-content-between gap-2 bg-primary bg-opacity-10 rounded-3 px-3 py-2">
            <div className="small fw-semibold text-primary">
              <i className="bi bi-shield-check me-1.5"></i>
              <strong>{selectedDocIds.length}</strong> document(s) selected for Loan Packet Cross-Check (Name / DOB / Checksum verification)
            </div>
            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary rounded-pill px-2.5 py-0.5"
                onClick={() => {
                  setSelectedDocIds([]);
                  setPacketReport(null);
                }}
              >
                Clear
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary rounded-pill px-3 fw-bold"
                disabled={selectedDocIds.length < 2 || checkingPacket}
                onClick={handleRunPacketCrossCheck}
              >
                {checkingPacket ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-1"></span>
                    Checking...
                  </>
                ) : (
                  <>
                    <i className="bi bi-diagram-3 me-1"></i> Cross-Check Selected Packet
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {banner && (
        <div className={`alert alert-${banner.type} alert-dismissible py-2 px-3 small rounded-3 mb-3`}>
          {banner.text}
          <button type="button" className="btn-close py-2" onClick={() => setBanner(null)}></button>
        </div>
      )}

      {/* KYC Packet Report Drawer */}
      {packetReport && (
        <div className="card border-primary border-opacity-25 rounded-4 shadow-sm mb-4">
          <div className="card-header bg-primary bg-opacity-10 border-0 py-3 px-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
            <div>
              <span
                className={`badge rounded-pill me-2 ${
                  packetReport.overallStatus === 'APPROVED'
                    ? 'bg-success'
                    : packetReport.overallStatus === 'REVIEW_REQUIRED'
                    ? 'bg-warning text-dark'
                    : 'bg-danger'
                }`}
              >
                {packetReport.overallStatus}
              </span>
              <strong className="text-slate-900">KYC Loan Packet Cross-Check Report</strong>
              <span className="ms-2 badge bg-white text-dark border">
                Match Score: {packetReport.matchScorePercent}%
              </span>
            </div>
            <button
              type="button"
              className="btn-close"
              onClick={() => setPacketReport(null)}
              aria-label="Close report"
            ></button>
          </div>
          <div className="card-body p-4">
            {packetReport.discrepancies.length > 0 && (
              <div className="alert alert-warning py-2 px-3 small mb-2">
                <strong className="d-block mb-1">
                  <i className="bi bi-exclamation-triangle-fill me-1"></i> Discrepancies Found:
                </strong>
                <ul className="mb-0 ps-3">
                  {packetReport.discrepancies.map((m: string, idx: number) => (
                    <li key={idx}>{m}</li>
                  ))}
                </ul>
              </div>
            )}
            {packetReport.passedChecks.length > 0 && (
              <div className="alert alert-success py-2 px-3 small mb-0">
                <strong className="d-block mb-1">
                  <i className="bi bi-check-circle-fill me-1"></i> Verified Checks:
                </strong>
                <ul className="mb-0 ps-3">
                  {packetReport.passedChecks.map((v: string, idx: number) => (
                    <li key={idx}>{v}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Content Area */}
      {loading ? (
        <div className="bg-white rounded-4 border p-5 text-center">
          <div className="spinner-border text-danger mb-2" role="status"></div>
          <p className="text-muted small mb-0">Loading your personal documents and PDF jobs...</p>
        </div>
      ) : activeTab === 'ocr' ? (
        filteredOcrDocs.length === 0 ? (
          <div className="bg-white rounded-4 border p-5 text-center">
            <i className="bi bi-inbox fs-1 text-muted d-block mb-2"></i>
            <h5 className="fw-bold text-slate-800">No OCR uploads found</h5>
            <p className="text-muted small mb-3">
              Upload an Aadhaar, PAN, RC, Driving Licence, or Delivery Order on the OCR workspace to see your extractions here.
            </p>
            <Link to="/ocr" className="btn btn-danger rounded-pill px-4 fw-bold btn-sm">
              Upload First Document
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-4 border overflow-hidden shadow-xs">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="bg-light text-muted small text-uppercase">
                  <tr>
                    <th className="ps-3" style={{ width: 42 }}>
                      <i className="bi bi-check2-square"></i>
                    </th>
                    <th>Document</th>
                    <th>Detected Type</th>
                    <th>Status</th>
                    <th>Duration</th>
                    <th>Uploaded At</th>
                    <th className="text-end pe-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOcrDocs.map((doc) => (
                    <tr key={doc.id}>
                      <td className="ps-3">
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={selectedDocIds.includes(doc.id)}
                          disabled={doc.status !== 'COMPLETED'}
                          onChange={() => toggleSelectDoc(doc.id)}
                          title="Select for KYC Loan Packet Cross-Check"
                        />
                      </td>
                      <td>
                        <div className="fw-semibold text-slate-900 text-truncate" style={{ maxWidth: 260 }}>
                          {doc.originalFileName}
                        </div>
                        <span className="text-muted" style={{ fontSize: '0.73rem' }}>
                          #{doc.id} &bull; {(doc.fileSize / 1024).toFixed(1)} KB
                        </span>
                      </td>
                      <td>
                        <span className="badge bg-slate-100 text-slate-800 border fw-semibold">
                          {(doc.documentType || 'OTHERS').replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`badge rounded-pill ${
                            doc.status === 'COMPLETED'
                              ? 'bg-success-subtle text-success'
                              : doc.status === 'FAILED'
                              ? 'bg-danger-subtle text-danger'
                              : 'bg-warning-subtle text-warning-emphasis'
                          }`}
                        >
                          {doc.status}
                        </span>
                      </td>
                      <td>
                        <span className="text-muted small">{doc.processingDuration || '-'}</span>
                      </td>
                      <td className="small text-muted">
                        {new Date(doc.createdAt).toLocaleString()}
                      </td>
                      <td className="text-end pe-3">
                        <div className="d-inline-flex gap-1">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary rounded-pill px-2.5 py-1 fw-semibold"
                            onClick={() => navigate(`/documents/${doc.id}`)}
                          >
                            <i className="bi bi-layout-split me-1"></i> Inspect & Edit
                          </button>
                          {doc.status === 'COMPLETED' && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary rounded-pill px-2 py-1"
                              onClick={() => api.downloadResult(doc.id, 'json', doc.originalFileName)}
                              title="Download JSON"
                            >
                              <i className="bi bi-filetype-json"></i>
                            </button>
                          )}
                          {doc.status === 'COMPLETED' && doc.documentType === 'AADHAR_CARD' && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger rounded-pill px-2 py-1"
                              onClick={() => api.downloadMaskedAadhaar(doc.id, doc.originalFileName)}
                              title="Download UIDAI Masked Aadhaar Image (First 8 Digits Blacked Out)"
                            >
                              <i className="bi bi-shield-lock-fill"></i>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : filteredPdfJobs.length === 0 ? (
        <div className="bg-white rounded-4 border p-5 text-center">
          <i className="bi bi-file-earmark-pdf fs-1 text-muted d-block mb-2"></i>
          <h5 className="fw-bold text-slate-800">No PDF tool jobs yet</h5>
          <p className="text-muted small mb-3">
            Merge, split, compress, sign, or run a multi-step PDF pipeline to view and re-download your output files here.
          </p>
          <Link to="/pdf-tools" className="btn btn-danger rounded-pill px-4 fw-bold btn-sm">
            Explore PDF Tools
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-4 border overflow-hidden shadow-xs">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="bg-light text-muted small text-uppercase">
                <tr>
                  <th className="ps-3">Tool</th>
                  <th>Output File</th>
                  <th>Status</th>
                  <th>Size</th>
                  <th>Duration</th>
                  <th>Created At</th>
                  <th className="text-end pe-3">Download</th>
                </tr>
              </thead>
              <tbody>
                {filteredPdfJobs.map((job) => (
                  <tr key={job.jobId}>
                    <td className="ps-3">
                      <span className="fw-bold text-slate-900">{job.toolDisplayName || job.toolName}</span>
                      <span className="d-block text-muted font-monospace" style={{ fontSize: '0.7rem' }}>
                        {job.jobId.slice(0, 12)}...
                      </span>
                    </td>
                    <td className="small fw-semibold text-slate-800">
                      {job.outputFileName || `${job.inputFileCount} input file(s)`}
                    </td>
                    <td>
                      <span
                        className={`badge rounded-pill ${
                          job.status === 'COMPLETED'
                            ? 'bg-success-subtle text-success'
                            : job.status === 'FAILED'
                            ? 'bg-danger-subtle text-danger'
                            : 'bg-warning-subtle text-warning-emphasis'
                        }`}
                      >
                        {job.status}
                      </span>
                    </td>
                    <td className="small text-muted">{job.outputFileFormattedSize || '-'}</td>
                    <td className="small text-muted">{job.processingDuration || '-'}</td>
                    <td className="small text-muted">
                      {job.createdAt ? new Date(job.createdAt).toLocaleString() : '-'}
                    </td>
                    <td className="text-end pe-3">
                      {job.status === 'COMPLETED' ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-success rounded-pill px-3 py-1 fw-semibold"
                          onClick={() => api.downloadPdfJobOutput(job.jobId, job.outputFileName || undefined)}
                        >
                          <i className="bi bi-download me-1"></i> Download
                        </button>
                      ) : (
                        <span className="text-muted small">{job.errorMessage || job.status}</span>
                      )}
                    </td>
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
