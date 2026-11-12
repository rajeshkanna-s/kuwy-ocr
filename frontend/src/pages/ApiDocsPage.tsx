import React, { useState, useEffect } from 'react';
import { api, getStoredToken } from '../services/api';

export const ApiDocsPage: React.FC = () => {
  // Live Token Generator State
  const [authEmail, setAuthEmail] = useState('demo@kuwy.com');
  const [authPassword, setAuthPassword] = useState('Password@123');
  const [liveToken, setLiveToken] = useState<string>(getStoredToken() || '');
  const [tokenLoading, setTokenLoading] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);

  // Auto-fetch demo token if none stored
  useEffect(() => {
    if (!liveToken) {
      handleGenerateLiveToken();
    }
  }, []);

  // Copy feedback state
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleGenerateLiveToken = async () => {
    setTokenLoading(true);
    setTokenError(null);
    try {
      const res = await api.login({ email: authEmail, password: authPassword });
      setLiveToken(res.token);
    } catch (err: any) {
      setTokenError(err.response?.data?.message || err.message || 'Authentication failed. Check credentials.');
    } finally {
      setTokenLoading(false);
    }
  };

  const activeToken = liveToken || '<YOUR_JWT_TOKEN>';

  return (
    <div className="container-fluid px-lg-5 px-3 py-4" style={{ maxWidth: '1280px' }}>
      {/* Page Title & Breadcrumb */}
      <div className="mb-4">
        <div className="d-flex align-items-center gap-2 mb-2">
          <span className="badge bg-danger text-white rounded-pill px-3 py-1 font-monospace" style={{ fontSize: '0.75rem' }}>
            REST API v1.0 • JWT Secured
          </span>
          <span className="badge bg-light text-muted border rounded-pill px-3 py-1 font-monospace" style={{ fontSize: '0.75rem' }}>
            Base URL: http://localhost:8085
          </span>
        </div>
        <h1 className="fw-bolder text-dark mb-2" style={{ letterSpacing: '-0.02em', fontSize: '2.4rem' }}>
          API Documentation & Integration Guide
        </h1>
        <p className="text-secondary" style={{ fontSize: '1.05rem', maxWidth: '820px', lineHeight: '1.6' }}>
          Complete developer reference for authenticating with JWT Bearer tokens and invoking Document OCR, KYC
          Extraction, and Kuwy Tools PDF manipulation endpoints.
        </p>
      </div>

      {/* ======================================================================
          SECTION 1: INTERACTIVE LIVE TOKEN GENERATOR & DEFAULT CREDENTIALS
          ====================================================================== */}
      <div className="card border-0 shadow-sm mb-5 p-4" style={{ borderRadius: '16px', background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', color: '#ffffff' }}>
        <div className="row align-items-center g-4">
          <div className="col-lg-6">
            <div className="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill mb-2" style={{ background: 'rgba(239, 68, 68, 0.2)', border: '1px solid rgba(248, 113, 113, 0.3)' }}>
              <i className="bi bi-key-fill text-danger"></i>
              <span className="small fw-bold text-danger text-uppercase" style={{ fontSize: '0.74rem' }}>
                JWT Authentication Required
              </span>
            </div>
            <h3 className="fw-bold text-white mb-2">Generate Live Test Token</h3>
            <p className="text-slate-300 small mb-3">
              All protected APIs require an <code className="text-info bg-dark px-2 py-1 rounded">Authorization: Bearer &lt;token&gt;</code> header.
              Use the pre-filled demo account or your own credentials below to generate a live JWT token.
            </p>

            <div className="p-3 rounded-3 mb-3" style={{ background: 'rgba(255, 255, 255, 0.06)', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
              <div className="row g-2 align-items-center">
                <div className="col-sm-5">
                  <label className="form-label text-slate-300 mb-1" style={{ fontSize: '0.75rem' }}>Email ID:</label>
                  <input
                    type="email"
                    className="form-control form-control-sm bg-dark text-white border-secondary"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                  />
                </div>
                <div className="col-sm-4">
                  <label className="form-label text-slate-300 mb-1" style={{ fontSize: '0.75rem' }}>Password:</label>
                  <input
                    type="password"
                    className="form-control form-control-sm bg-dark text-white border-secondary"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                  />
                </div>
                <div className="col-sm-3 d-flex align-items-end pt-3">
                  <button
                    className="btn btn-sm btn-danger w-100 fw-bold"
                    onClick={handleGenerateLiveToken}
                    disabled={tokenLoading}
                  >
                    {tokenLoading ? 'Authenticating...' : 'Get Token'}
                  </button>
                </div>
              </div>
              {tokenError && (
                <div className="alert alert-danger py-1 px-2 small mt-2 mb-0" style={{ fontSize: '0.75rem' }}>
                  {tokenError}
                </div>
              )}
            </div>

            <div className="d-flex gap-3 text-slate-400 small flex-wrap" style={{ fontSize: '0.78rem' }}>
              <div><strong className="text-white">Default User:</strong> demo@kuwy.com / Password@123</div>
              <div><strong className="text-white">Default Admin:</strong> admin@kuwy.com / Password@123</div>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="p-3 rounded-3" style={{ background: 'rgba(0, 0, 0, 0.35)', border: '1px solid rgba(255, 255, 255, 0.12)' }}>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <span className="small text-uppercase fw-bold text-slate-400" style={{ fontSize: '0.72rem', letterSpacing: '0.04em' }}>
                  Active Bearer Token (Dynamic on this page)
                </span>
                <button
                  className="btn btn-xs btn-outline-light py-1 px-2 fw-semibold"
                  style={{ fontSize: '0.72rem' }}
                  onClick={() => handleCopy('activeToken', activeToken)}
                >
                  <i className={`bi ${copiedId === 'activeToken' ? 'bi-check-lg text-success' : 'bi-clipboard'}`}></i>
                  <span className="ms-1">{copiedId === 'activeToken' ? 'Copied!' : 'Copy Token'}</span>
                </button>
              </div>

              <div
                className="font-monospace text-info small p-2 rounded bg-black"
                style={{ fontSize: '0.72rem', wordBreak: 'break-all', maxHeight: '110px', overflowY: 'auto' }}
              >
                {activeToken}
              </div>
              <div className="text-slate-400 small mt-2" style={{ fontSize: '0.72rem' }}>
                <i className="bi bi-info-circle text-info me-1"></i>
                All cURL commands below will automatically include this token in their <code>-H &quot;Authorization: Bearer ...&quot;</code> parameter.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================================
          SECTION 2: AUTHENTICATION API ENDPOINTS
          ====================================================================== */}
      <div className="mb-5">
        <h2 className="fw-bold text-dark mb-3 pb-2 border-bottom d-flex align-items-center gap-2">
          <i className="bi bi-shield-lock-fill text-danger"></i>
          <span>1. Authentication Endpoints</span>
        </h2>

        {/* 1.1 Sign Up */}
        <div className="card border-0 shadow-sm p-4 mb-4" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
            <div className="d-flex align-items-center gap-2">
              <span className="badge bg-success px-2 py-1 font-monospace fw-bold">POST</span>
              <span className="fw-bold font-monospace text-dark">/api/v1/auth/signup</span>
              <span className="text-muted small ms-2">— Register a new user</span>
            </div>
            <span className="badge bg-light text-muted border font-monospace small">Public Endpoint</span>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-lg-6">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>Input JSON</span>
                <button
                  className="btn btn-sm btn-link text-decoration-none p-0 text-muted"
                  onClick={() => handleCopy('signupInput', JSON.stringify({
                    name: 'Rajesh Kannas',
                    email: 'rajesh@example.com',
                    mobile: '+91 9876543210',
                    password: 'Password@123',
                    confirmPassword: 'Password@123'
                  }, null, 2))}
                >
                  <i className="bi bi-clipboard me-1"></i>
                  {copiedId === 'signupInput' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="p-3 bg-light rounded-3 border font-monospace small mb-0" style={{ fontSize: '0.75rem' }}>
{`{
  "name": "Rajesh Kannas",
  "email": "rajesh@example.com",
  "mobile": "+91 9876543210",
  "password": "Password@123",
  "confirmPassword": "Password@123"
}`}
              </pre>
            </div>

            <div className="col-lg-6">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>Output JSON (201 Created)</span>
                <button
                  className="btn btn-sm btn-link text-decoration-none p-0 text-muted"
                  onClick={() => handleCopy('signupOutput', JSON.stringify({
                    token: 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...',
                    tokenType: 'Bearer',
                    expiresInSeconds: 86400,
                    user: {
                      id: 3,
                      name: 'Rajesh Kannas',
                      email: 'rajesh@example.com',
                      mobile: '+91 9876543210',
                      role: 'ROLE_USER',
                      isActive: true
                    }
                  }, null, 2))}
                >
                  <i className="bi bi-clipboard me-1"></i>
                  {copiedId === 'signupOutput' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="p-3 bg-light rounded-3 border font-monospace small mb-0" style={{ fontSize: '0.75rem' }}>
{`{
  "token": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...",
  "tokenType": "Bearer",
  "expiresInSeconds": 86400,
  "user": {
    "id": 3,
    "name": "Rajesh Kannas",
    "email": "rajesh@example.com",
    "mobile": "+91 9876543210",
    "role": "ROLE_USER",
    "isActive": true
  }
}`}
              </pre>
            </div>
          </div>

          <div>
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>Ready-to-Run cURL Command</span>
              <button
                className="btn btn-sm btn-link text-decoration-none p-0 text-danger fw-bold"
                onClick={() => handleCopy('signupCurl', `curl -X POST "http://localhost:8085/api/v1/auth/signup" \\
  -H "Content-Type: application/json" \\
  -d '{"name":"Rajesh Kannas","email":"rajesh@example.com","mobile":"+91 9876543210","password":"Password@123","confirmPassword":"Password@123"}'`)}
              >
                <i className="bi bi-clipboard me-1"></i>
                {copiedId === 'signupCurl' ? 'Copied cURL!' : 'Copy cURL'}
              </button>
            </div>
            <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.78rem' }}>
{`curl -X POST "http://localhost:8085/api/v1/auth/signup" \\
  -H "Content-Type: application/json" \\
  -d '{"name":"Rajesh Kannas","email":"rajesh@example.com","mobile":"+91 9876543210","password":"Password@123","confirmPassword":"Password@123"}'`}
            </pre>
          </div>
        </div>

        {/* 1.2 Login */}
        <div className="card border-0 shadow-sm p-4 mb-4" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
            <div className="d-flex align-items-center gap-2">
              <span className="badge bg-success px-2 py-1 font-monospace fw-bold">POST</span>
              <span className="fw-bold font-monospace text-dark">/api/v1/auth/login</span>
              <span className="text-muted small ms-2">— Authenticate & obtain JWT Bearer token</span>
            </div>
            <span className="badge bg-light text-muted border font-monospace small">Public Endpoint</span>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-lg-6">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>Input JSON</span>
              </div>
              <pre className="p-3 bg-light rounded-3 border font-monospace small mb-0" style={{ fontSize: '0.75rem' }}>
{`{
  "email": "demo@kuwy.com",
  "password": "Password@123"
}`}
              </pre>
            </div>

            <div className="col-lg-6">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>Output JSON (200 OK)</span>
              </div>
              <pre className="p-3 bg-light rounded-3 border font-monospace small mb-0" style={{ fontSize: '0.75rem' }}>
{`{
  "token": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...",
  "tokenType": "Bearer",
  "expiresInSeconds": 86400,
  "user": {
    "id": 1,
    "name": "Kuwy Demo User",
    "email": "demo@kuwy.com",
    "role": "ROLE_USER"
  }
}`}
              </pre>
            </div>
          </div>

          <div>
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>cURL Command</span>
              <button
                className="btn btn-sm btn-link text-decoration-none p-0 text-danger fw-bold"
                onClick={() => handleCopy('loginCurl', `curl -X POST "http://localhost:8085/api/v1/auth/login" \\
  -H "Content-Type: application/json" \\
  -d '{"email":"demo@kuwy.com","password":"Password@123"}'`)}
              >
                <i className="bi bi-clipboard me-1"></i>
                {copiedId === 'loginCurl' ? 'Copied cURL!' : 'Copy cURL'}
              </button>
            </div>
            <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.78rem' }}>
{`curl -X POST "http://localhost:8085/api/v1/auth/login" \\
  -H "Content-Type: application/json" \\
  -d '{"email":"demo@kuwy.com","password":"Password@123"}'`}
            </pre>
          </div>
        </div>

        {/* 1.3 Profile /me */}
        <div className="card border-0 shadow-sm p-4 mb-4" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
            <div className="d-flex align-items-center gap-2">
              <span className="badge bg-primary px-2 py-1 font-monospace fw-bold">GET</span>
              <span className="fw-bold font-monospace text-dark">/api/v1/auth/me</span>
              <span className="text-muted small ms-2">— Get Authenticated User Details</span>
            </div>
            <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle font-monospace small">Requires Bearer Token</span>
          </div>

          <div>
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>cURL Command</span>
              <button
                className="btn btn-sm btn-link text-decoration-none p-0 text-danger fw-bold"
                onClick={() => handleCopy('meCurl', `curl -X GET "http://localhost:8085/api/v1/auth/me" \\
  -H "Authorization: Bearer ${activeToken}"`)}
              >
                <i className="bi bi-clipboard me-1"></i>
                {copiedId === 'meCurl' ? 'Copied cURL!' : 'Copy cURL'}
              </button>
            </div>
            <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.78rem' }}>
{`curl -X GET "http://localhost:8085/api/v1/auth/me" \\
  -H "Authorization: Bearer ${activeToken}"`}
            </pre>
          </div>
        </div>
      </div>

      {/* ======================================================================
          SECTION 3: DOCUMENT OCR & KYC EXTRACTION API
          ====================================================================== */}
      <div className="mb-5">
        <h2 className="fw-bold text-dark mb-3 pb-2 border-bottom d-flex align-items-center gap-2">
          <i className="bi bi-file-earmark-person text-primary"></i>
          <span>2. Document OCR & KYC Extraction API</span>
        </h2>

        {/* 2.1 Upload and Extract Document */}
        <div className="card border-0 shadow-sm p-4 mb-4" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
            <div className="d-flex align-items-center gap-2">
              <span className="badge bg-success px-2 py-1 font-monospace fw-bold">POST</span>
              <span className="fw-bold font-monospace text-dark">/api/documents</span>
              <span className="text-muted small ms-2">— Upload & Extract Identity Document</span>
            </div>
            <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle font-monospace small">Requires Bearer Token</span>
          </div>

          <p className="small text-secondary mb-3">
            Supports single or multi-page documents: <strong>AADHAR_CARD</strong>, <strong>PAN_CARD</strong>, <strong>RC_COPY</strong>, <strong>VOTER_ID</strong>, <strong>PASSPORT</strong>, <strong>LICENCE_COPY</strong>, <strong>INVOICE_BILL</strong>, <strong>DO_COPY</strong>, or <strong>OTHERS</strong>.
          </p>

          <div className="row g-3 mb-3">
            <div className="col-lg-6">
              <span className="small fw-bold text-muted text-uppercase d-block mb-1" style={{ fontSize: '0.72rem' }}>Multipart Form Fields</span>
              <pre className="p-3 bg-light rounded-3 border font-monospace small mb-0" style={{ fontSize: '0.75rem' }}>
{`file: [Binary File: JPEG, PNG, PDF, DOCX]
documentType: "AADHAR_CARD" (or PAN_CARD, RC_COPY, etc.)
language: "eng" (or tam, hin)`}
              </pre>
            </div>

            <div className="col-lg-6">
              <span className="small fw-bold text-muted text-uppercase d-block mb-1" style={{ fontSize: '0.72rem' }}>Output JSON (KYC Extracted Fields)</span>
              <pre className="p-3 bg-light rounded-3 border font-monospace small mb-0" style={{ fontSize: '0.75rem' }}>
{`{
  "id": 142,
  "fileName": "sample_aadhaar.jpg",
  "documentType": "AADHAR_CARD",
  "extractedFields": {
    "id": "1234 5678 9012",
    "name": "Karthik Subramanian",
    "dob": "14/08/1988",
    "gender": "Male",
    "address": "42 Anna Nagar, Chennai"
  },
  "status": "COMPLETED"
}`}
              </pre>
            </div>
          </div>

          <div>
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>cURL Command</span>
              <button
                className="btn btn-sm btn-link text-decoration-none p-0 text-danger fw-bold"
                onClick={() => handleCopy('ocrCurl', `curl -X POST "http://localhost:8085/api/documents" \\
  -H "Authorization: Bearer ${activeToken}" \\
  -F "file=@/path/to/aadhaar_card.jpg" \\
  -F "documentType=AADHAR_CARD" \\
  -F "language=eng"`)}
              >
                <i className="bi bi-clipboard me-1"></i>
                {copiedId === 'ocrCurl' ? 'Copied cURL!' : 'Copy cURL'}
              </button>
            </div>
            <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.78rem' }}>
{`curl -X POST "http://localhost:8085/api/documents" \\
  -H "Authorization: Bearer ${activeToken}" \\
  -F "file=@/path/to/aadhaar_card.jpg" \\
  -F "documentType=AADHAR_CARD" \\
  -F "language=eng"`}
            </pre>
          </div>
        </div>
      </div>

      {/* ======================================================================
          SECTION 4: KUWY TOOLS (PDF PROCESSING) APIS
          ====================================================================== */}
      <div className="mb-5">
        <h2 className="fw-bold text-dark mb-3 pb-2 border-bottom d-flex align-items-center gap-2">
          <i className="bi bi-file-earmark-pdf text-danger"></i>
          <span>3. Kuwy Tools (PDF Processing Platform) APIs</span>
        </h2>

        {/* 3.1 Word to PDF */}
        <div className="card border-0 shadow-sm p-4 mb-4" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
            <div className="d-flex align-items-center gap-2">
              <span className="badge bg-success px-2 py-1 font-monospace fw-bold">POST</span>
              <span className="fw-bold font-monospace text-dark">/api/v1/convert/word-to-pdf</span>
              <span className="text-muted small ms-2">— Convert Word (DOC, DOCX) to PDF</span>
            </div>
            <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle font-monospace small">Requires Bearer Token</span>
          </div>

          <div className="d-flex justify-content-between align-items-center mb-1">
            <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>cURL Command</span>
            <button
              className="btn btn-sm btn-link text-decoration-none p-0 text-danger fw-bold"
              onClick={() => handleCopy('wordCurl', `curl -X POST "http://localhost:8085/api/v1/convert/word-to-pdf" \\
  -H "Authorization: Bearer ${activeToken}" \\
  -F "file=@sample_word.docx"`)}
            >
              <i className="bi bi-clipboard me-1"></i>
              {copiedId === 'wordCurl' ? 'Copied cURL!' : 'Copy cURL'}
            </button>
          </div>
          <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.78rem' }}>
{`curl -X POST "http://localhost:8085/api/v1/convert/word-to-pdf" \\
  -H "Authorization: Bearer ${activeToken}" \\
  -F "file=@sample_word.docx"`}
          </pre>
        </div>

        {/* 3.2 Merge PDF */}
        <div className="card border-0 shadow-sm p-4 mb-4" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
            <div className="d-flex align-items-center gap-2">
              <span className="badge bg-success px-2 py-1 font-monospace fw-bold">POST</span>
              <span className="fw-bold font-monospace text-dark">/api/v1/organize/merge</span>
              <span className="text-muted small ms-2">— Merge Multiple PDFs</span>
            </div>
            <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle font-monospace small">Requires Bearer Token</span>
          </div>

          <div className="d-flex justify-content-between align-items-center mb-1">
            <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>cURL Command</span>
            <button
              className="btn btn-sm btn-link text-decoration-none p-0 text-danger fw-bold"
              onClick={() => handleCopy('mergeCurl', `curl -X POST "http://localhost:8085/api/v1/organize/merge" \\
  -H "Authorization: Bearer ${activeToken}" \\
  -F "files=@document1.pdf" \\
  -F "files=@document2.pdf"`)}
            >
              <i className="bi bi-clipboard me-1"></i>
              {copiedId === 'mergeCurl' ? 'Copied cURL!' : 'Copy cURL'}
            </button>
          </div>
          <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.78rem' }}>
{`curl -X POST "http://localhost:8085/api/v1/organize/merge" \\
  -H "Authorization: Bearer ${activeToken}" \\
  -F "files=@document1.pdf" \\
  -F "files=@document2.pdf"`}
          </pre>
        </div>

        {/* 3.3 Compress PDF */}
        <div className="card border-0 shadow-sm p-4 mb-4" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
            <div className="d-flex align-items-center gap-2">
              <span className="badge bg-success px-2 py-1 font-monospace fw-bold">POST</span>
              <span className="fw-bold font-monospace text-dark">/api/v1/optimize/compress</span>
              <span className="text-muted small ms-2">— Compress PDF</span>
            </div>
            <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle font-monospace small">Requires Bearer Token</span>
          </div>

          <div className="d-flex justify-content-between align-items-center mb-1">
            <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>cURL Command</span>
            <button
              className="btn btn-sm btn-link text-decoration-none p-0 text-danger fw-bold"
              onClick={() => handleCopy('compressCurl', `curl -X POST "http://localhost:8085/api/v1/optimize/compress" \\
  -H "Authorization: Bearer ${activeToken}" \\
  -F "file=@large_document.pdf"`)}
            >
              <i className="bi bi-clipboard me-1"></i>
              {copiedId === 'compressCurl' ? 'Copied cURL!' : 'Copy cURL'}
            </button>
          </div>
          <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.78rem' }}>
{`curl -X POST "http://localhost:8085/api/v1/optimize/compress" \\
  -H "Authorization: Bearer ${activeToken}" \\
  -F "file=@large_document.pdf"`}
          </pre>
        </div>

        {/* 3.4 Watermark PDF */}
        <div className="card border-0 shadow-sm p-4 mb-4" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
            <div className="d-flex align-items-center gap-2">
              <span className="badge bg-success px-2 py-1 font-monospace fw-bold">POST</span>
              <span className="fw-bold font-monospace text-dark">/api/v1/edit/watermark</span>
              <span className="text-muted small ms-2">— Add Diagonal Text Watermark</span>
            </div>
            <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle font-monospace small">Requires Bearer Token</span>
          </div>

          <div className="d-flex justify-content-between align-items-center mb-1">
            <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>cURL Command</span>
            <button
              className="btn btn-sm btn-link text-decoration-none p-0 text-danger fw-bold"
              onClick={() => handleCopy('watermarkCurl', `curl -X POST "http://localhost:8085/api/v1/edit/watermark" \\
  -H "Authorization: Bearer ${activeToken}" \\
  -F "file=@document.pdf" \\
  -F "text=CONFIDENTIAL" \\
  -F "opacity=0.35" \\
  -F "fontSize=48"`)}
            >
              <i className="bi bi-clipboard me-1"></i>
              {copiedId === 'watermarkCurl' ? 'Copied cURL!' : 'Copy cURL'}
            </button>
          </div>
          <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.78rem' }}>
{`curl -X POST "http://localhost:8085/api/v1/edit/watermark" \\
  -H "Authorization: Bearer ${activeToken}" \\
  -F "file=@document.pdf" \\
  -F "text=CONFIDENTIAL" \\
  -F "opacity=0.35" \\
  -F "fontSize=48"`}
          </pre>
        </div>

        {/* 3.5 Check Status & Download Result */}
        <div className="card border-0 shadow-sm p-4 mb-4" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <h5 className="fw-bold text-dark mb-3">Checking Status & Downloading Processed Output</h5>

          <div className="mb-3">
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>1. Check Job Status</span>
              <button
                className="btn btn-sm btn-link text-decoration-none p-0 text-danger fw-bold"
                onClick={() => handleCopy('statusCurl', `curl -X GET "http://localhost:8085/api/v1/jobs/{jobId}" \\
  -H "Authorization: Bearer ${activeToken}"`)}
              >
                <i className="bi bi-clipboard me-1"></i>
                {copiedId === 'statusCurl' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.78rem' }}>
{`curl -X GET "http://localhost:8085/api/v1/jobs/{jobId}" \\
  -H "Authorization: Bearer ${activeToken}"`}
            </pre>
          </div>

          <div>
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>2. Download Output File</span>
              <button
                className="btn btn-sm btn-link text-decoration-none p-0 text-danger fw-bold"
                onClick={() => handleCopy('downloadCurl', `curl -O -J -X GET "http://localhost:8085/api/v1/jobs/{jobId}/download" \\
  -H "Authorization: Bearer ${activeToken}"`)}
              >
                <i className="bi bi-clipboard me-1"></i>
                {copiedId === 'downloadCurl' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.78rem' }}>
{`curl -O -J -X GET "http://localhost:8085/api/v1/jobs/{jobId}/download" \\
  -H "Authorization: Bearer ${activeToken}"`}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};

