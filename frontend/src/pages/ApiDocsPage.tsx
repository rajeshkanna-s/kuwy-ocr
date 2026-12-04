import React, { useState } from 'react';
import { API_BASE, api, getStoredToken } from '../services/api';
import { isValidKuwyInEmail, KUWY_IN_EMAIL_ERROR } from '../utils/security';

export const ApiDocsPage: React.FC = () => {
  // Active Primary Tab: Separating Converter Tools APIs from Document OCR & KYC APIs
  const [activeTab, setActiveTab] = useState<'converters' | 'ocr' | 'auth'>('converters');

  // Code snippet language selector (DEFAULT TO CURL as requested)
  const [mobileLang, setMobileLang] = useState<'curl' | 'swift' | 'kotlin' | 'flutter' | 'reactnative'>('curl');

  // Search filter for converters
  const [converterSearch, setConverterSearch] = useState('');

  // Selected sub-category for converters
  const [converterCategory, setConverterCategory] = useState<'all' | 'documents' | 'optimization' | 'pages' | 'security' | 'data'>('all');

  // Live Token Generator State (never prefill or auto-login with hardcoded credentials)
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [liveToken, setLiveToken] = useState<string>(getStoredToken() || '');
  const [tokenLoading, setTokenLoading] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);

  // Live Catalog Discovery Test
  const [catalogData, setCatalogData] = useState<any>(null);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Copy feedback state
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleGenerateLiveToken = async () => {
    if (!authEmail.trim() || !authPassword) {
      setTokenError('Enter your registered @kuwy.in email and password to generate a Bearer token.');
      return;
    }
    if (!isValidKuwyInEmail(authEmail)) {
      setTokenError(KUWY_IN_EMAIL_ERROR);
      return;
    }
    setTokenLoading(true);
    setTokenError(null);
    try {
      const res = await api.login({ email: authEmail.trim().toLowerCase(), password: authPassword });
      setLiveToken(res.token);
    } catch (err: any) {
      setTokenError(err.response?.data?.message || err.message || 'Authentication failed. Check credentials.');
    } finally {
      setTokenLoading(false);
    }
  };

  const fetchLiveCatalog = async () => {
    if (!activeToken) {
      setCatalogError('Sign in or generate a Bearer token first.');
      return;
    }
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const rootUrl = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE;
      const res = await fetch(`${rootUrl}/api/v1/converters`, {
        headers: {
          'Authorization': `Bearer ${activeToken}`,
        },
      });
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const data = await res.json();
      setCatalogData(data);
    } catch (err: any) {
      setCatalogError(err.message || 'Failed to fetch catalog.');
    } finally {
      setCatalogLoading(false);
    }
  };

  const activeToken = liveToken || '<YOUR_JWT_TOKEN>';

  // Filtered direct converters
  const filteredConverters = ALL_CONVERTERS.filter((tool) => {
    const matchesSearch =
      tool.name.toLowerCase().includes(converterSearch.toLowerCase()) ||
      tool.endpoint.toLowerCase().includes(converterSearch.toLowerCase()) ||
      tool.desc.toLowerCase().includes(converterSearch.toLowerCase());
    const matchesCategory =
      converterCategory === 'all' || tool.category === converterCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="container-fluid px-lg-5 px-3 py-4 animate-fade-in" style={{ maxWidth: '1420px' }}>
      {/* Page Header */}
      <div className="mb-4">
        <div className="d-flex align-items-center gap-2 mb-2 flex-wrap">
          <span className="badge rounded-pill px-3 py-1 fw-bold font-monospace" style={{ backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', fontSize: '0.75rem' }}>
            Kuwy API v1.0 • Enterprise Edition
          </span>
          <span className="badge rounded-pill px-3 py-1 font-monospace" style={{ backgroundColor: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', fontSize: '0.75rem' }}>
            <i className="bi bi-shield-lock-fill text-primary me-1"></i>Auth: Bearer JWT Token (Universal)
          </span>
          <span className="badge rounded-pill px-3 py-1 font-monospace" style={{ backgroundColor: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0', fontSize: '0.75rem' }}>
            <span className="spinner-grow spinner-grow-sm me-1 text-success" style={{ width: '0.45rem', height: '0.45rem' }}></span>
            Live: http://localhost:8085
          </span>
        </div>
        <h1 className="fw-bolder text-dark mb-2" style={{ letterSpacing: '-0.025em', fontSize: '2.2rem' }}>
          API Documentation & Integration Hub
        </h1>
        <p className="text-secondary" style={{ fontSize: '1.02rem', maxWidth: '960px', lineHeight: '1.6' }}>
          High-performance RESTful file processing and OCR identity extraction APIs built for mobile engineering teams (iOS, Android, Flutter, React Native) and enterprise cloud integrations.
        </p>
      </div>

      {/* Prominent Bearer Token Confirmation Banner */}
      <div className="card border-0 shadow-sm mb-4 p-4" style={{ borderRadius: '16px', background: 'linear-gradient(to right, #f8fafc, #f1f5f9)', border: '1px solid #e2e8f0' }}>
        <div className="d-flex align-items-start gap-3">
          <div className="p-3 rounded-circle text-white d-flex align-items-center justify-content-center flex-shrink-0 shadow-sm" style={{ width: '48px', height: '48px', background: 'linear-gradient(135deg, #2563eb, #1d4ed8)' }}>
            <i className="bi bi-shield-check fs-5"></i>
          </div>
          <div className="flex-grow-1">
            <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
              <h5 className="fw-bold text-dark mb-0">Universal Bearer Token Authentication (Confirmed)</h5>
              <span className="badge bg-success-subtle text-success border border-success-subtle rounded-pill px-2.5 py-1 small fw-bold">
                <i className="bi bi-check-circle-fill me-1"></i>Verified: Hits Every API
              </span>
            </div>
            <p className="text-secondary small mb-3" style={{ lineHeight: '1.55', maxWidth: '1000px' }}>
              <strong>Yes — once you obtain a Bearer Token via Login, you can use that exact same Bearer Token to hit EVERY API across Kuwy.</strong> You do not need separate tokens for different endpoints. The token authorizes your client for all <strong>25 Converter APIs</strong> and all <strong>Document OCR &amp; Unique ID Lookup APIs</strong>.
            </p>

            {/* 3 Step Visual Token Flow */}
            <div className="row g-2">
              <div className="col-md-4">
                <div className="p-3 bg-white rounded-3 border h-100 shadow-xs" style={{ borderColor: '#e2e8f0' }}>
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <span className="d-inline-flex align-items-center justify-content-center rounded-circle text-white fw-bold" style={{ width: '22px', height: '22px', fontSize: '0.75rem', backgroundColor: '#2563eb' }}>1</span>
                    <span className="fw-bold text-dark small">Authenticate Once</span>
                  </div>
                  <p className="text-muted small mb-0" style={{ fontSize: '0.78rem' }}>
                    Call <code>POST /api/v1/auth/login</code> with credentials to receive your signed JWT Bearer token (valid 24h).
                  </p>
                </div>
              </div>

              <div className="col-md-4">
                <div className="p-3 bg-white rounded-3 border h-100 shadow-xs" style={{ borderColor: '#e2e8f0' }}>
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <span className="d-inline-flex align-items-center justify-content-center rounded-circle text-white fw-bold" style={{ width: '22px', height: '22px', fontSize: '0.75rem', backgroundColor: '#7c3aed' }}>2</span>
                    <span className="fw-bold text-dark small">Attach Authorization Header</span>
                  </div>
                  <p className="text-muted small mb-0" style={{ fontSize: '0.78rem' }}>
                    Include <code>Authorization: Bearer &lt;token&gt;</code> on every subsequent request from your mobile or client app.
                  </p>
                </div>
              </div>

              <div className="col-md-4">
                <div className="p-3 bg-white rounded-3 border h-100 shadow-xs" style={{ borderColor: '#e2e8f0' }}>
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <span className="d-inline-flex align-items-center justify-content-center rounded-circle text-white fw-bold" style={{ width: '22px', height: '22px', fontSize: '0.75rem', backgroundColor: '#059669' }}>3</span>
                    <span className="fw-bold text-dark small">Access All Endpoints</span>
                  </div>
                  <p className="text-muted small mb-0" style={{ fontSize: '0.78rem' }}>
                    Full access unlocked for direct streaming converters, document ingestion, Tesseract OCR, and telemetry.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Primary Category Separation Tabs: Converter Tools vs OCR APIs vs Auth */}
      <div className="d-flex align-items-stretch align-items-sm-center gap-2 border-bottom mb-4 flex-column flex-sm-row pb-2">
        <button
          className={`btn btn-md rounded-pill px-4 py-2 fw-bold d-flex align-items-center justify-content-center gap-2 transition-all ${activeTab === 'converters' ? 'btn-dark shadow-sm text-white' : 'btn-outline-secondary bg-white text-secondary'
            }`}
          onClick={() => setActiveTab('converters')}
        >
          <i className={`bi bi-arrow-repeat fs-6 ${activeTab === 'converters' ? 'text-info' : 'text-primary'}`}></i>
          <span>1. Converter Tools APIs</span>
          <span className={`badge rounded-pill px-2 ${activeTab === 'converters' ? 'bg-primary text-white' : 'bg-light text-muted border'}`}>25 Tools</span>
        </button>

        <button
          className={`btn btn-md rounded-pill px-4 py-2 fw-bold d-flex align-items-center justify-content-center gap-2 transition-all ${activeTab === 'ocr' ? 'btn-dark shadow-sm text-white' : 'btn-outline-secondary bg-white text-secondary'
            }`}
          onClick={() => setActiveTab('ocr')}
        >
          <i className="bi bi-file-earmark-person fs-6 text-success"></i>
          <span>2. Document OCR APIs</span>
          <span className={`badge rounded-pill px-2 ${activeTab === 'ocr' ? 'bg-success text-white' : 'bg-light text-muted border'}`}>4 Steps • 5 APIs</span>
        </button>

        <button
          className={`btn btn-md rounded-pill px-4 py-2 fw-bold d-flex align-items-center justify-content-center gap-2 transition-all ${activeTab === 'auth' ? 'btn-dark shadow-sm text-white' : 'btn-outline-secondary bg-white text-secondary'
            }`}
          onClick={() => setActiveTab('auth')}
        >
          <i className="bi bi-shield-lock-fill fs-6 text-warning"></i>
          <span>3. Authentication & Tokens</span>
        </button>
      </div>

      {/* ======================================================================
          SECTION 1: CONVERTER TOOLS APIS (SEPARATE)
          ====================================================================== */}
      {activeTab === 'converters' && (
        <div>
          {/* Step-by-Step Guide for Converter Tools - Professional Enterprise Design */}
          <div className="card border shadow-sm mb-4 bg-white" style={{ borderRadius: '16px', borderColor: '#e2e8f0' }}>
            <div className="p-4 border-bottom" style={{ borderColor: '#f1f5f9' }}>
              <div className="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-3">
                <div>
                  <div className="d-flex align-items-center gap-2 mb-2 flex-wrap">
                    <span className="badge rounded-pill px-3 py-1 font-monospace fw-bold" style={{ backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', fontSize: '0.72rem' }}>
                      STEP-BY-STEP INTEGRATION GUIDE
                    </span>
                    <span className="badge rounded-pill px-3 py-1 font-monospace" style={{ backgroundColor: '#f8fafc', color: '#475569', border: '1px solid #e2e8f0', fontSize: '0.72rem' }}>
                      DIRECT STREAMING ARCHITECTURE
                    </span>
                  </div>
                  <h3 className="fw-bolder text-dark mb-1" style={{ letterSpacing: '-0.02em' }}>
                    How to Use Converter Tools APIs
                  </h3>
                  <p className="text-secondary small mb-0" style={{ maxWidth: '850px', lineHeight: '1.6' }}>
                    All document converter endpoints stream the processed binary file (PDF, JPG, ZIP) back immediately without asynchronous polling or queuing delays. Data converters accept and return normalized JSON payloads.
                  </p>
                </div>

                <div className="p-3 rounded-3 border bg-light text-end shadow-xs" style={{ borderColor: '#e2e8f0' }}>
                  <span className="small text-muted d-block mb-1 fw-semibold" style={{ fontSize: '0.75rem' }}>Authentication Options:</span>
                  <div className="d-flex align-items-center justify-content-end gap-1 mb-1">
                    <span className="badge bg-success-subtle text-success border border-success-subtle rounded px-2 py-0.5 font-monospace" style={{ fontSize: '0.75rem' }}>
                      Authorization: Bearer &lt;token&gt;
                    </span>
                  </div>
                  <span className="text-muted small" style={{ fontSize: '0.72rem' }}>Secures all 25+ converter tools</span>
                </div>
              </div>

              {/* 4 Steps Flow - Clean Numbered Cards */}
              <div className="row g-3">
                <div className="col-md-3">
                  <div className="p-3 rounded-3 border h-100 bg-white" style={{ borderColor: '#e2e8f0', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <span className="d-inline-flex align-items-center justify-content-center rounded-circle text-white fw-bold shadow-xs" style={{ width: '24px', height: '24px', fontSize: '0.78rem', backgroundColor: '#2563eb' }}>1</span>
                      <span className="fw-bold text-dark small">Set Auth Header</span>
                    </div>
                    <p className="text-secondary small mb-0" style={{ fontSize: '0.78rem', lineHeight: '1.5' }}>
                      Pass <code>Authorization: Bearer &lt;token&gt;</code> on every HTTP request.
                    </p>
                  </div>
                </div>

                <div className="col-md-3">
                  <div className="p-3 rounded-3 border h-100 bg-white" style={{ borderColor: '#e2e8f0', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <span className="d-inline-flex align-items-center justify-content-center rounded-circle text-white fw-bold shadow-xs" style={{ width: '24px', height: '24px', fontSize: '0.78rem', backgroundColor: '#0284c7' }}>2</span>
                      <span className="fw-bold text-dark small">Format Request</span>
                    </div>
                    <p className="text-secondary small mb-0" style={{ fontSize: '0.78rem', lineHeight: '1.5' }}>
                      Use <code>multipart/form-data</code> with field <code>file</code> for documents, or <code>application/json</code> for developer utilities.
                    </p>
                  </div>
                </div>

                <div className="col-md-3">
                  <div className="p-3 rounded-3 border h-100 bg-white" style={{ borderColor: '#e2e8f0', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <span className="d-inline-flex align-items-center justify-content-center rounded-circle text-white fw-bold shadow-xs" style={{ width: '24px', height: '24px', fontSize: '0.78rem', backgroundColor: '#059669' }}>3</span>
                      <span className="fw-bold text-dark small">Receive Stream Output</span>
                    </div>
                    <p className="text-secondary small mb-0" style={{ fontSize: '0.78rem', lineHeight: '1.5' }}>
                      Download binary bytes directly. Filename is provided in <code>Content-Disposition: attachment</code> header.
                    </p>
                  </div>
                </div>

                <div className="col-md-3">
                  <div className="p-3 rounded-3 border h-100 bg-white" style={{ borderColor: '#e2e8f0', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <span className="d-inline-flex align-items-center justify-content-center rounded-circle text-white fw-bold shadow-xs" style={{ width: '24px', height: '24px', fontSize: '0.78rem', backgroundColor: '#dc2626' }}>4</span>
                      <span className="fw-bold text-dark small">Handle Failures</span>
                    </div>
                    <p className="text-secondary small mb-0" style={{ fontSize: '0.78rem', lineHeight: '1.5' }}>
                      Catch HTTP 400 (Bad Request), 401 (Unauthorized), or 415. Parse the standardized JSON error envelope.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* macOS Developer Terminal Console */}
            <div className="p-3 p-md-4" style={{ backgroundColor: '#0f172a', borderBottomLeftRadius: '16px', borderBottomRightRadius: '16px' }}>
              <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2 pb-2 border-bottom" style={{ borderColor: '#334155' }}>
                {/* macOS Window Controls + Title */}
                <div className="d-flex align-items-center gap-2">
                  <div className="d-flex align-items-center gap-1.5 me-2">
                    <span className="rounded-circle d-inline-block" style={{ width: '11px', height: '11px', backgroundColor: '#ef4444' }}></span>
                    <span className="rounded-circle d-inline-block" style={{ width: '11px', height: '11px', backgroundColor: '#f59e0b' }}></span>
                    <span className="rounded-circle d-inline-block" style={{ width: '11px', height: '11px', backgroundColor: '#10b981' }}></span>
                  </div>
                  <span className="font-monospace small fw-semibold" style={{ fontSize: '0.78rem', color: '#e2e8f0' }}>
                    <i className="bi bi-terminal-fill me-1.5" style={{ color: '#94a3b8' }}></i> Developer Console • Code Snippet
                  </span>
                </div>

                {/* Language Pill Selector */}
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  {([
                    { id: 'curl', label: 'cURL (Default)', icon: 'bi-terminal' },
                    { id: 'swift', label: 'Swift (iOS)', icon: 'bi-apple' },
                    { id: 'kotlin', label: 'Kotlin (Android)', icon: 'bi-android2' },
                    { id: 'flutter', label: 'Flutter', icon: 'bi-layers' },
                    { id: 'reactnative', label: 'React Native', icon: 'bi-code-square' },
                  ] as const).map((langOpt) => {
                    const isActive = mobileLang === langOpt.id;
                    return (
                      <button
                        key={langOpt.id}
                        type="button"
                        className="rounded-pill px-3 py-1 fw-bold transition-all d-inline-flex align-items-center gap-1"
                        style={{
                          fontSize: '0.74rem',
                          backgroundColor: isActive ? '#2563eb' : '#1e293b',
                          color: isActive ? '#ffffff' : '#e2e8f0',
                          border: isActive ? '1px solid #3b82f6' : '1px solid #475569',
                          cursor: 'pointer',
                        }}
                        onClick={() => setMobileLang(langOpt.id)}
                      >
                        <i className={`bi ${langOpt.icon}`}></i>
                        <span>{langOpt.label}</span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    className="py-1 px-3 ms-1 rounded-pill fw-semibold d-inline-flex align-items-center gap-1"
                    style={{
                      fontSize: '0.72rem',
                      backgroundColor: '#1e293b',
                      color: '#f8fafc',
                      border: '1px solid #94a3b8',
                      cursor: 'pointer',
                    }}
                    onClick={() => {
                      const code = getMobileCodeSnippet(mobileLang);
                      handleCopy(`mobileSnippet_${mobileLang}`, code);
                    }}
                  >
                    <i className={`bi ${copiedId === `mobileSnippet_${mobileLang}` ? 'bi-check-lg text-success' : 'bi-clipboard'}`}></i>
                    <span>{copiedId === `mobileSnippet_${mobileLang}` ? 'Copied Snippet!' : 'Copy Snippet'}</span>
                  </button>
                </div>
              </div>

              {/* Console Code View */}
              <pre className="p-3 rounded-3 font-monospace small mb-0" style={{ fontSize: '0.77rem', backgroundColor: '#020617', color: '#e2e8f0', maxHeight: '320px', overflowY: 'auto', border: '1px solid #1e293b', lineHeight: '1.6' }}>
                {getMobileCodeSnippet(mobileLang)}
              </pre>
            </div>
          </div>

          {/* Standardized Failure & Error Handling Envelope Reference */}
          <div className="card border-0 shadow-sm mb-4 p-4" style={{ borderRadius: '14px', background: '#fff', border: '1px solid #fee2e2' }}>
            <div className="d-flex align-items-center gap-2 mb-2">
              <span className="badge bg-danger px-2 py-1 font-monospace fw-bold">ERROR SPECIFICATION</span>
              <h5 className="fw-bold text-dark mb-0">Standardized API Failure Envelope (All Converter APIs)</h5>
            </div>
            <p className="text-secondary small mb-3">
              Whenever an error occurs (such as invalid file format, corrupted PDF, wrong password, or missing parameter), the backend immediately rejects the request with an appropriate HTTP status code (400, 401, or 415) and returns this structured JSON error envelope:
            </p>

            <div className="row g-3">
              <div className="col-md-6">
                <span className="small fw-bold text-danger text-uppercase d-block mb-1" style={{ fontSize: '0.72rem' }}>
                  Failure Example 1: 400 Bad Request (Invalid File Format)
                </span>
                <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.74rem' }}>
                  {`HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "status": 400,
  "error": "Bad Request",
  "message": "Invalid file format. Word converter only accepts .docx or .doc files.",
  "path": "/api/v1/convert/direct/word-to-pdf",
  "timestamp": "2026-11-12T18:47:50"
}`}
                </pre>
              </div>

              <div className="col-md-6">
                <span className="small fw-bold text-danger text-uppercase d-block mb-1" style={{ fontSize: '0.72rem' }}>
                  Failure Example 2: 401 Unauthorized (Missing or Invalid Auth Key)
                </span>
                <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.74rem' }}>
                  {`HTTP/1.1 401 Unauthorized
Content-Type: application/json

{
  "status": 401,
  "error": "Unauthorized",
  "message": "Full authentication is required. Please provide Authorization: Bearer <token> header.",
  "path": "/api/v1/convert/direct/merge",
  "timestamp": "2026-11-12T18:48:10"
}`}
                </pre>
              </div>
            </div>
          </div>

          {/* Catalog Discovery Live Inspector */}
          <div className="card border-0 shadow-sm p-3 mb-4" style={{ borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
              <div className="d-flex align-items-center gap-2">
                <span className="badge bg-success px-2 py-1 font-monospace fw-bold">GET</span>
                <span className="fw-bold font-monospace text-dark">/api/v1/converters</span>
                <span className="text-secondary small">— Dynamic JSON catalog of all converters</span>
              </div>
              <div className="d-flex gap-2">
                <button
                  className="btn btn-sm btn-outline-danger fw-bold"
                  onClick={() => handleCopy('catalogCurl', `curl -X GET "http://localhost:8085/api/v1/converters" -H "Authorization: Bearer ${activeToken}"`)}
                >
                  <i className={`bi ${copiedId === 'catalogCurl' ? 'bi-check-lg text-success' : 'bi-clipboard'} me-1`}></i>
                  {copiedId === 'catalogCurl' ? 'Copied cURL!' : 'Copy cURL'}
                </button>
                <button
                  className="btn btn-sm btn-outline-primary fw-bold"
                  onClick={fetchLiveCatalog}
                  disabled={catalogLoading}
                >
                  {catalogLoading ? 'Querying Backend...' : 'Test Catalog API Live'}
                </button>
              </div>
            </div>

            <div className="mt-2">
              <pre className="p-2 bg-dark text-white rounded font-monospace small mb-0" style={{ fontSize: '0.74rem' }}>
                {`curl -X GET "http://localhost:8085/api/v1/converters" \\
  -H "Authorization: Bearer ${activeToken}"`}
              </pre>
            </div>

            {catalogError && (
              <div className="alert alert-danger py-1 px-3 small mt-2 mb-0" style={{ fontSize: '0.75rem' }}>
                {catalogError}
              </div>
            )}

            {catalogData && (
              <div className="mt-3">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="small fw-bold text-success" style={{ fontSize: '0.72rem' }}>
                    <i className="bi bi-check-circle-fill me-1"></i> Live 200 OK Response ({catalogData.totalConverters} converters available)
                  </span>
                  <button
                    className="btn btn-sm btn-link text-decoration-none p-0 text-muted"
                    onClick={() => handleCopy('catalogData', JSON.stringify(catalogData, null, 2))}
                  >
                    <i className="bi bi-clipboard me-1"></i>
                    {copiedId === 'catalogData' ? 'Copied' : 'Copy JSON'}
                  </button>
                </div>
                <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.72rem', maxHeight: '200px', overflowY: 'auto' }}>
                  {JSON.stringify(catalogData, null, 2)}
                </pre>
              </div>
            )}
          </div>

          {/* Converter Category Filter Pills & Search */}
          <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
            <div className="d-flex gap-2 flex-wrap">
              <button
                className={`btn btn-sm rounded-pill fw-semibold ${converterCategory === 'all' ? 'btn-danger' : 'btn-outline-secondary'}`}
                onClick={() => setConverterCategory('all')}
              >
                All Converters ({ALL_CONVERTERS.length})
              </button>
              <button
                className={`btn btn-sm rounded-pill fw-semibold ${converterCategory === 'documents' ? 'btn-danger' : 'btn-outline-secondary'}`}
                onClick={() => setConverterCategory('documents')}
              >
                Format Converters (4)
              </button>
              <button
                className={`btn btn-sm rounded-pill fw-semibold ${converterCategory === 'optimization' ? 'btn-danger' : 'btn-outline-secondary'}`}
                onClick={() => setConverterCategory('optimization')}
              >
                Compression (2)
              </button>
              <button
                className={`btn btn-sm rounded-pill fw-semibold ${converterCategory === 'pages' ? 'btn-danger' : 'btn-outline-secondary'}`}
                onClick={() => setConverterCategory('pages')}
              >
                Page Tools (7)
              </button>
              <button
                className={`btn btn-sm rounded-pill fw-semibold ${converterCategory === 'security' ? 'btn-danger' : 'btn-outline-secondary'}`}
                onClick={() => setConverterCategory('security')}
              >
                Security & Annotations (5)
              </button>
              <button
                className={`btn btn-sm rounded-pill fw-semibold ${converterCategory === 'data' ? 'btn-danger' : 'btn-outline-secondary'}`}
                onClick={() => setConverterCategory('data')}
              >
                Data Converters (5)
              </button>
            </div>

            <div style={{ maxWidth: '280px', width: '100%' }}>
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-white border-end-0">
                  <i className="bi bi-search text-muted"></i>
                </span>
                <input
                  type="text"
                  className="form-control border-start-0"
                  placeholder="Filter converters..."
                  value={converterSearch}
                  onChange={(e) => setConverterSearch(e.target.value)}
                />
                {converterSearch && (
                  <button className="btn btn-outline-secondary" onClick={() => setConverterSearch('')}>
                    <i className="bi bi-x"></i>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Complete List of Converters with Step-by-Step Input, Output & Failure Details */}
          <div className="row g-4">
            {filteredConverters.map((tool) => (
              <div key={tool.id} className="col-lg-6">
                <div className="card h-100 border-0 shadow-sm p-3" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                  {/* Card Header */}
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <div className="d-flex align-items-center gap-2">
                      <span className="badge bg-danger px-2 py-1 font-monospace fw-bold" style={{ fontSize: '0.7rem' }}>
                        {tool.method}
                      </span>
                      <h5 className="fw-bold text-dark mb-0" style={{ fontSize: '1rem' }}>{tool.name}</h5>
                    </div>
                    <span className="badge bg-light text-muted border font-monospace small" style={{ fontSize: '0.68rem' }}>
                      Streams: {tool.returns}
                    </span>
                  </div>

                  <p className="text-secondary small mb-2" style={{ fontSize: '0.82rem' }}>
                    {tool.desc}
                  </p>

                  {/* Endpoint & Field Spec */}
                  <div className="p-2 rounded bg-light border mb-2 font-monospace" style={{ fontSize: '0.74rem' }}>
                    <div className="text-dark fw-bold">{tool.endpoint}</div>
                    <div className="text-muted small mt-1">
                      <strong>Content-Type:</strong> <code>{tool.contentType}</code>
                      {tool.field && <span className="ms-2">| <strong>Field:</strong> <code>{tool.field}</code> ({tool.accepts})</span>}
                      {tool.params && <span className="ms-2">| <strong>Params:</strong> {tool.params}</span>}
                    </div>
                  </div>

                  {/* Input & Output Specifications */}
                  <div className="row g-2 mb-2">
                    <div className="col-12">
                      <span className="small fw-bold text-muted text-uppercase d-block" style={{ fontSize: '0.68rem' }}>
                        Input Payload / Parameter Specification
                      </span>
                      <pre className="p-2 bg-light rounded border font-monospace small mb-0" style={{ fontSize: '0.72rem', whiteSpace: 'pre-wrap' }}>
                        {tool.inputSpec}
                      </pre>
                    </div>

                    <div className="col-12">
                      <div className="row g-2">
                        <div className="col-md-6">
                          <span className="small fw-bold text-success text-uppercase d-block" style={{ fontSize: '0.68rem' }}>
                            Success Response (200 OK)
                          </span>
                          <pre className="p-2 bg-light rounded border font-monospace small mb-0" style={{ fontSize: '0.7rem', maxHeight: '110px', overflowY: 'auto' }}>
                            {tool.successResponse}
                          </pre>
                        </div>
                        <div className="col-md-6">
                          <span className="small fw-bold text-danger text-uppercase d-block" style={{ fontSize: '0.68rem' }}>
                            Failure Response (400 Bad Request)
                          </span>
                          <pre className="p-2 bg-light rounded border font-monospace small mb-0" style={{ fontSize: '0.7rem', maxHeight: '110px', overflowY: 'auto' }}>
                            {tool.failureResponse}
                          </pre>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* DEFAULT VISIBLE cURL CODE BLOCK */}
                  <div className="mt-2">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.68rem', letterSpacing: '0.04em' }}>
                        Ready-to-Run cURL Command (Default)
                      </span>
                      <button
                        className="btn btn-xs btn-outline-danger py-1 px-2 fw-semibold"
                        style={{ fontSize: '0.7rem' }}
                        onClick={() => handleCopy(tool.id, tool.curl)}
                      >
                        <i className={`bi ${copiedId === tool.id ? 'bi-check-lg text-success' : 'bi-clipboard'} me-1`}></i>
                        {copiedId === tool.id ? 'Copied cURL!' : 'Copy cURL'}
                      </button>
                    </div>
                    <pre className="p-2 bg-dark text-white rounded font-monospace small mb-0" style={{ fontSize: '0.74rem', overflowX: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                      {tool.curl}
                    </pre>
                  </div>

                  <div className="d-flex justify-content-between align-items-center mt-2 pt-2 border-top">
                    <span className="text-muted small" style={{ fontSize: '0.7rem' }}>
                      Auth: <code>Bearer &lt;token&gt;</code>
                    </span>
                    <span className="text-success small fw-semibold" style={{ fontSize: '0.7rem' }}>
                      <i className="bi bi-shield-check me-1"></i> Authenticated
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ======================================================================
          SECTION 2: DOCUMENT OCR & KYC APIS (STEP-BY-STEP LINED SEQUENCE)
          ====================================================================== */}
      {activeTab === 'ocr' && (
        <div>
          {/* OCR Overview & Clear 4-Step Sequence Banner */}
          <div className="card border shadow-sm mb-4 bg-white" style={{ borderRadius: '16px', borderColor: '#e2e8f0' }}>
            <div className="p-4">
              <div className="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-3">
                <div>
                  <div className="d-flex align-items-center gap-2 mb-2 flex-wrap">
                    <span className="badge rounded-pill px-3 py-1 font-monospace fw-bold" style={{ backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', fontSize: '0.72rem' }}>
                      STEP-BY-STEP DOCUMENT OCR GUIDE
                    </span>
                    <span className="badge rounded-pill px-3 py-1 font-monospace" style={{ backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', fontSize: '0.72rem' }}>
                      AUTH FIRST • THEN CURL ➔ INPUT ➔ OUTPUT
                    </span>
                  </div>
                  <h3 className="fw-bolder text-dark mb-1" style={{ letterSpacing: '-0.02em' }}>
                    Document OCR &amp; Identity KYC Extraction API
                  </h3>
                  <p className="text-secondary small mb-0" style={{ maxWidth: '880px', lineHeight: '1.6' }}>
                    Extract structured identity metadata from <strong>Aadhaar Card</strong>, <strong>PAN Card</strong>, <strong>Driving Licence</strong>, <strong>Voter ID</strong>, <strong>Passport</strong>, <strong>RC Copy</strong>, <strong>Invoice / Bill</strong>, and <strong>Delivery Order (DO Copy)</strong> (or pass <code>AUTO</code> for automatic detection). <strong>Follow the exact steps in order below.</strong>
                  </p>
                </div>

                <div className="p-3 rounded-3 border bg-light text-end shadow-xs" style={{ borderColor: '#e2e8f0' }}>
                  <span className="small text-muted d-block mb-1 fw-semibold" style={{ fontSize: '0.75rem' }}>Mandatory Auth Header:</span>
                  <div className="d-flex align-items-center justify-content-end gap-1 mb-1">
                    <span className="badge bg-success-subtle text-success border border-success-subtle rounded px-2 py-0.5 font-monospace" style={{ fontSize: '0.75rem' }}>
                      Authorization: Bearer &lt;token&gt;
                    </span>
                  </div>
                  <span className="text-muted small" style={{ fontSize: '0.72rem' }}>
                    {liveToken ? 'Live token active in cURLs below' : 'Generate token in Step 1 below'}
                  </span>
                </div>
              </div>

              {/* Clear 4-Step Interactive API Overview */}
              <div className="row g-3">
                <div className="col-md-6 col-xl-3">
                  <button
                    type="button"
                    onClick={() => document.getElementById('ocr-step-1')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    className="w-100 text-start p-3 rounded-3 border h-100 bg-white"
                    style={{ borderColor: '#bfdbfe', backgroundColor: '#f8fafc', cursor: 'pointer' }}
                  >
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <span className="d-inline-flex align-items-center justify-content-center rounded-circle text-white fw-bold shadow-xs flex-shrink-0" style={{ width: '24px', height: '24px', fontSize: '0.78rem', backgroundColor: '#2563eb' }}>1</span>
                      <span className="fw-bold text-dark small">Hit Auth API First</span>
                    </div>
                    <div className="mb-1">
                      <code className="small fw-semibold text-primary">POST /api/v1/auth/login</code>
                    </div>
                    <p className="text-secondary small mb-0" style={{ fontSize: '0.76rem', lineHeight: '1.45' }}>
                      Get your JWT <strong>Bearer Token</strong> first. Required on every OCR call below.
                    </p>
                  </button>
                </div>

                <div className="col-md-6 col-xl-3">
                  <button
                    type="button"
                    onClick={() => document.getElementById('ocr-step-2')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    className="w-100 text-start p-3 rounded-3 border h-100 bg-white"
                    style={{ borderColor: '#bbf7d0', backgroundColor: '#f0fdf4', cursor: 'pointer' }}
                  >
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <span className="d-inline-flex align-items-center justify-content-center rounded-circle text-white fw-bold shadow-xs flex-shrink-0" style={{ width: '24px', height: '24px', fontSize: '0.78rem', backgroundColor: '#059669' }}>2</span>
                      <span className="fw-bold text-dark small">Run OCR (1 Call + Unique ID)</span>
                    </div>
                    <div className="mb-1">
                      <code className="small fw-semibold text-success">POST /api/documents</code>
                    </div>
                    <p className="text-secondary small mb-0" style={{ fontSize: '0.76rem', lineHeight: '1.45' }}>
                      Creates &amp; stores a new <code>uniqueId</code> and returns full OCR JSON immediately.
                    </p>
                  </button>
                </div>

                <div className="col-md-6 col-xl-3">
                  <button
                    type="button"
                    onClick={() => document.getElementById('ocr-step-3')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    className="w-100 text-start p-3 rounded-3 border h-100 bg-white"
                    style={{ borderColor: '#ddd6fe', backgroundColor: '#faf5ff', cursor: 'pointer' }}
                  >
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <span className="d-inline-flex align-items-center justify-content-center rounded-circle text-white fw-bold shadow-xs flex-shrink-0" style={{ width: '24px', height: '24px', fontSize: '0.78rem', backgroundColor: '#7c3aed' }}>3</span>
                      <span className="fw-bold text-dark small">Fetch by Unique ID</span>
                    </div>
                    <div className="mb-1">
                      <code className="small fw-semibold" style={{ color: '#6d28d9' }}>GET /api/documents/unique/&#123;uniqueId&#125;</code>
                    </div>
                    <p className="text-secondary small mb-0" style={{ fontSize: '0.76rem', lineHeight: '1.45' }}>
                      Re-fetch the exact same OCR JSON anytime using the saved <code>uniqueId</code>.
                    </p>
                  </button>
                </div>

                <div className="col-md-6 col-xl-3">
                  <button
                    type="button"
                    onClick={() => document.getElementById('ocr-step-4')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    className="w-100 text-start p-3 rounded-3 border h-100 bg-white"
                    style={{ borderColor: '#e2e8f0', backgroundColor: '#ffffff', cursor: 'pointer' }}
                  >
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <span className="d-inline-flex align-items-center justify-content-center rounded-circle text-white fw-bold shadow-xs flex-shrink-0" style={{ width: '24px', height: '24px', fontSize: '0.78rem', backgroundColor: '#475569' }}>4</span>
                      <span className="fw-bold text-dark small">Stateless Direct OCR</span>
                    </div>
                    <div className="mb-1">
                      <code className="small fw-semibold text-danger">/api/v1/convert/direct/ocr</code>
                    </div>
                    <p className="text-secondary small mb-0" style={{ fontSize: '0.76rem', lineHeight: '1.45' }}>
                      Run image/PDF OCR without DB persistence (returns same JSON schema).
                    </p>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* ==================================================================
              STEP 1: FIRST HIT AUTH API TO GET AUTH TOKEN
              ================================================================== */}
          <div id="ocr-step-1" className="card border-0 shadow-sm p-4 mb-4" style={{ borderRadius: '14px', border: '2px solid #bfdbfe', backgroundColor: '#ffffff', scrollMarginTop: '90px' }}>
            <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2 pb-3 border-bottom">
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <span className="badge bg-primary px-2.5 py-1 fw-bold" style={{ fontSize: '0.75rem' }}>STEP 1 — DO THIS FIRST</span>
                <span className="badge bg-success px-2 py-1 font-monospace fw-bold">POST</span>
                <span className="fw-bold font-monospace text-dark fs-5">/api/v1/auth/login</span>
                <span className="text-muted small">— Hit Auth API to Get Your Bearer Auth Token</span>
              </div>
              <span className="badge bg-light text-dark border font-monospace small">No Header Needed for Login</span>
            </div>

            <div className="alert alert-primary py-2 px-3 small mb-3 d-flex align-items-center gap-2" style={{ backgroundColor: '#eff6ff', borderColor: '#bfdbfe', color: '#1e3a8a' }}>
              <i className="bi bi-info-circle-fill fs-6 flex-shrink-0"></i>
              <span>
                <strong>Start Here:</strong> First hit the Auth API below with your registered <code>@kuwy.in</code> email &amp; password to obtain your JWT <code>token</code>. Then pass <code>Authorization: Bearer &lt;token&gt;</code> in Step 2, Step 3, and Step 4.
              </span>
            </div>

            {/* Inline Quick Token Generator for Instant OCR Testing */}
            <div className="p-3 rounded-3 mb-4 border bg-light" style={{ borderColor: '#cbd5e1' }}>
              <div className="row g-2 align-items-end">
                <div className="col-md-4">
                  <label className="form-label text-dark fw-semibold mb-1" style={{ fontSize: '0.75rem' }}>Quick Test Login — Email (@kuwy.in):</label>
                  <input
                    type="email"
                    className="form-control form-control-sm bg-white"
                    placeholder="user@kuwy.in"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label text-dark fw-semibold mb-1" style={{ fontSize: '0.75rem' }}>Password:</label>
                  <input
                    type="password"
                    className="form-control form-control-sm bg-white"
                    placeholder="Enter password"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                  />
                </div>
                <div className="col-md-4 d-flex gap-2">
                  <button
                    className="btn btn-sm btn-primary fw-bold flex-grow-1"
                    onClick={handleGenerateLiveToken}
                    disabled={tokenLoading}
                  >
                    <i className="bi bi-key-fill me-1"></i>
                    {tokenLoading ? 'Getting Token...' : 'Get Auth Token Now'}
                  </button>
                  {liveToken && (
                    <button
                      className="btn btn-sm btn-outline-success fw-bold text-nowrap"
                      onClick={() => handleCopy('ocrStep1Token', liveToken)}
                    >
                      <i className={`bi ${copiedId === 'ocrStep1Token' ? 'bi-check-lg' : 'bi-clipboard'} me-1`}></i>
                      {copiedId === 'ocrStep1Token' ? 'Copied!' : 'Copy Token'}
                    </button>
                  )}
                </div>
              </div>
              {tokenError && (
                <div className="alert alert-danger py-1 px-2 small mt-2 mb-0" style={{ fontSize: '0.75rem' }}>
                  {tokenError}
                </div>
              )}
              {liveToken && !tokenError && (
                <div className="mt-2 small text-success fw-semibold d-flex align-items-center gap-1" style={{ fontSize: '0.74rem' }}>
                  <i className="bi bi-check-circle-fill"></i>
                  <span>Active Bearer Token loaded! All cURL examples below now use your live token automatically.</span>
                </div>
              )}
            </div>

            {/* Lined 1: cURL */}
            <div className="mb-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small fw-bold text-dark text-uppercase d-flex align-items-center gap-2" style={{ fontSize: '0.74rem' }}>
                  <span className="badge bg-dark rounded-pill">1</span> cURL Command (Get Auth Token)
                </span>
                <button
                  className="btn btn-sm btn-outline-danger fw-bold py-1 px-2.5"
                  style={{ fontSize: '0.74rem' }}
                  onClick={() => handleCopy('ocrAuthCurl', `curl -X POST "http://localhost:8085/api/v1/auth/login" \\
  -H "Content-Type: application/json" \\
  -d '{"email":"<YOUR_EMAIL>@kuwy.in","password":"<YOUR_PASSWORD>"}'`)}
                >
                  <i className={`bi ${copiedId === 'ocrAuthCurl' ? 'bi-check-lg text-success' : 'bi-clipboard'} me-1`}></i>
                  {copiedId === 'ocrAuthCurl' ? 'Copied cURL!' : 'Copy cURL'}
                </button>
              </div>
              <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.78rem', overflowX: 'auto' }}>
                {`curl -X POST "http://localhost:8085/api/v1/auth/login" \\
  -H "Content-Type: application/json" \\
  -d '{"email":"<YOUR_EMAIL>@kuwy.in","password":"<YOUR_PASSWORD>"}'`}
              </pre>
            </div>

            {/* Lined 2: Input Format */}
            <div className="mb-3">
              <span className="small fw-bold text-dark text-uppercase d-flex align-items-center gap-2 mb-1" style={{ fontSize: '0.74rem' }}>
                <span className="badge bg-secondary rounded-pill">2</span> Input Format (JSON Request Body)
              </span>
              <pre className="p-3 bg-light rounded-3 border font-monospace small mb-0" style={{ fontSize: '0.75rem' }}>
                {`Method: POST
URL:    http://localhost:8085/api/v1/auth/login
Header: Content-Type: application/json

Body (JSON):
{
  "email": "user@kuwy.in",        // Required: must be an active @kuwy.in account
  "password": "YourPassword@123"  // Required
}`}
              </pre>
            </div>

            {/* Lined 3: Outputs */}
            <div>
              <span className="small fw-bold text-dark text-uppercase d-flex align-items-center gap-2 mb-2" style={{ fontSize: '0.74rem' }}>
                <span className="badge bg-success rounded-pill">3</span> Outputs (Copy the <code>token</code> field from 200 OK)
              </span>
              <div className="row g-3">
                <div className="col-lg-6">
                  <span className="small fw-bold text-success text-uppercase d-block mb-1" style={{ fontSize: '0.7rem' }}>
                    Success Output (200 OK)
                  </span>
                  <pre className="p-3 bg-light rounded-3 border font-monospace small mb-0 h-100" style={{ fontSize: '0.74rem' }}>
                    {`{
  "token": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...",
  "tokenType": "Bearer",
  "expiresInSeconds": 86400,
  "user": {
    "id": 1,
    "name": "Kuwy User",
    "email": "user@kuwy.in",
    "role": "ROLE_USER"
  }
}`}
                  </pre>
                </div>
                <div className="col-lg-6">
                  <span className="small fw-bold text-danger text-uppercase d-block mb-1" style={{ fontSize: '0.7rem' }}>
                    Failure Output (401 Unauthorized)
                  </span>
                  <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0 h-100" style={{ fontSize: '0.74rem' }}>
                    {`HTTP/1.1 401 Unauthorized
Content-Type: application/json

{
  "status": 401,
  "error": "Unauthorized",
  "message": "Invalid email or password."
}`}
                  </pre>
                </div>
              </div>
            </div>
          </div>

          {/* ==================================================================
              STEP 2: DOCUMENT OCR & KYC EXTRACTION (1-CALL UNIFIED JSON)
              ================================================================== */}
          <div id="ocr-step-2" className="card border-0 shadow-sm p-4 mb-4" style={{ borderRadius: '14px', border: '1px solid #e2e8f0', scrollMarginTop: '90px' }}>
            <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2 pb-3 border-bottom">
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <span className="badge bg-success px-2 py-1 fw-bold" style={{ fontSize: '0.75rem' }}>STEP 2 — DOCUMENT OCR (1-CALL JSON)</span>
                <span className="badge bg-success px-2 py-1 font-monospace fw-bold">POST</span>
                <span className="fw-bold font-monospace text-dark fs-5">/api/documents</span>
                <span className="text-muted small">— Extract Document OCR &amp; Structured KYC JSON Immediately</span>
              </div>
              <span className="badge bg-dark text-white font-monospace small"><i className="bi bi-shield-lock-fill me-1 text-warning"></i>Bearer Token Required • JSON Only</span>
            </div>

            <p className="text-secondary small mb-3">
              Executes OCR and KYC field extraction <strong>synchronously in a single call</strong>, stores the record and a new generated <code>uniqueId</code> in the database, and immediately returns extracted fields + text. Save <code>uniqueId</code> from the response if you ever want to re-fetch the same document&apos;s OCR JSON later in <strong>Step 3</strong>.
            </p>

            {/* Lined 1: cURL First */}
            <div className="mb-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small fw-bold text-dark text-uppercase d-flex align-items-center gap-2" style={{ fontSize: '0.74rem' }}>
                  <span className="badge bg-dark rounded-pill">1</span> cURL Command (Pass Token from Step 1)
                </span>
                <button
                  className="btn btn-sm btn-outline-danger fw-bold py-1 px-2.5"
                  style={{ fontSize: '0.74rem' }}
                  onClick={() => handleCopy('ocrCurl', `curl -X POST "http://localhost:8085/api/documents" \\
  -H "Authorization: Bearer ${activeToken}" \\
  -F "file=@/path/to/aadhaar_card.jpg" \\
  -F "documentType=AUTO" \\
  -F "language=eng"`)}
                >
                  <i className={`bi ${copiedId === 'ocrCurl' ? 'bi-check-lg text-success' : 'bi-clipboard'} me-1`}></i>
                  {copiedId === 'ocrCurl' ? 'Copied cURL!' : 'Copy cURL'}
                </button>
              </div>
              <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.78rem', overflowX: 'auto' }}>
                {`curl -X POST "http://localhost:8085/api/documents" \\
  -H "Authorization: Bearer ${activeToken}" \\
  -F "file=@/path/to/aadhaar_card.jpg" \\
  -F "documentType=AUTO" \\
  -F "language=eng"`}
              </pre>
            </div>

            {/* Lined 2: Input Format */}
            <div className="mb-3">
              <span className="small fw-bold text-dark text-uppercase d-flex align-items-center gap-2 mb-1" style={{ fontSize: '0.74rem' }}>
                <span className="badge bg-secondary rounded-pill">2</span> Input Format (Headers &amp; Multipart Form Fields)
              </span>
              <pre className="p-3 bg-light rounded-3 border font-monospace small mb-0" style={{ fontSize: '0.75rem', whiteSpace: 'pre-wrap' }}>
                {`Method:       POST
URL:          http://localhost:8085/api/documents
Content-Type: multipart/form-data

Required Header:
  Authorization: Bearer <YOUR_JWT_TOKEN>   (obtained from Step 1)

Form Fields (-F):
  file         (Required): Binary file (.jpg, .jpeg, .png, .pdf, .txt, .doc, .docx — up to 50MB)
  documentType (Optional): "AUTO" (default, auto-detects KYC type) | "AADHAR_CARD" | "PAN_CARD" |
                           "LICENCE_COPY" | "VOTER_ID" | "PASSPORT" | "RC_COPY" | "INVOICE_BILL" | "DO_COPY" | "OTHERS"
  language     (Optional): "eng" (default) | "tam" | "hin"
  webhookUrl   (Optional): HTTPS/HTTP URL to receive callback notification`}
              </pre>
            </div>

            {/* Lined 3: Outputs */}
            <div>
              <span className="small fw-bold text-dark text-uppercase d-flex align-items-center gap-2 mb-2" style={{ fontSize: '0.74rem' }}>
                <span className="badge bg-success rounded-pill">3</span> Outputs (Unified OCR JSON — Same Structure Across All OCR APIs)
              </span>
              <div className="row g-3">
                <div className="col-lg-7">
                  <span className="small fw-bold text-success text-uppercase d-block mb-1" style={{ fontSize: '0.7rem' }}>
                    Success Output JSON (200 OK — Complete OCR Details)
                  </span>
                  <pre className="p-3 bg-light rounded-3 border font-monospace small mb-0 h-100" style={{ fontSize: '0.73rem' }}>
                    {`{
  "success": true,
  "id": 1042,
  "documentId": 1042,
  "uniqueId": "8f3c2e1a-7b4d-4c9a-9e12-5a6b7c8d9e0f",
  "fileName": "aadhaar_card.jpg",
  "fileType": "image/jpeg",
  "documentType": "AADHAR_CARD",
  "language": "eng",
  "status": "COMPLETED",
  "totalPages": 1,
  "confidence": 96.4,
  "requiresReview": false,
  "warnings": [],
  "processingTimeMs": 1240,
  "processingDuration": "1.24s",
  "extractedFields": {
    "id": "9876 5432 1098",
    "name": "Karthik Subramanian",
    "dob": "14/08/1988",
    "gender": "Male",
    "address": "42 Anna Nagar, Chennai, Tamil Nadu 600040",
    "documentType": "AADHAR_CARD"
  },
  "extractedText": "GOVERNMENT OF INDIA ... 9876 5432 1098 ...",
  "createdAt": "2026-11-18T14:55:10"
}`}
                  </pre>
                </div>
                <div className="col-lg-5">
                  <span className="small fw-bold text-danger text-uppercase d-block mb-1" style={{ fontSize: '0.7rem' }}>
                    Failure Output (400 / 401 / 422 JSON)
                  </span>
                  <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0 h-100" style={{ fontSize: '0.73rem' }}>
                    {`// 400 Bad Request (Missing/invalid file)
{
  "status": 400,
  "error": "Bad Request",
  "message": "File part 'file' is required and cannot be empty.",
  "path": "/api/documents"
}

// 401 Unauthorized (Missing/expired Bearer token)
{
  "status": 401,
  "error": "Unauthorized",
  "message": "Full authentication is required. Please obtain a Bearer token from POST /api/v1/auth/login."
}

// 422 Unprocessable Entity (OCR error)
{
  "status": 422,
  "error": "OCR Error",
  "message": "Document OCR processing failed."
}`}
                  </pre>
                </div>
              </div>
            </div>
          </div>

          {/* ==================================================================
              STEP 3: GET SAME DOCUMENT OCR DETAILS BY UNIQUE ID
              ================================================================== */}
          <div id="ocr-step-3" className="card border-0 shadow-sm p-4 mb-4" style={{ borderRadius: '14px', border: '2px solid #ddd6fe', backgroundColor: '#ffffff', scrollMarginTop: '90px' }}>
            <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2 pb-3 border-bottom">
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <span className="badge px-2 py-1 fw-bold text-white" style={{ fontSize: '0.75rem', backgroundColor: '#7c3aed' }}>STEP 3 — FETCH BY UNIQUE ID</span>
                <span className="badge bg-primary px-2 py-1 font-monospace fw-bold">GET</span>
                <span className="fw-bold font-monospace text-dark fs-5">/api/documents/unique/&#123;uniqueId&#125;</span>
                <span className="text-muted small">— Retrieve Saved OCR Details Using Unique ID</span>
              </div>
              <span className="badge bg-dark text-white font-monospace small"><i className="bi bi-shield-lock-fill me-1 text-warning"></i>Bearer Token Required • Exact Same JSON</span>
            </div>

            <p className="text-secondary small mb-3">
              Every call to <code>POST /api/documents</code> generates and stores a new <code>uniqueId</code> (UUID) in the database and returns it in the JSON response. Whenever you want to fetch that same document&apos;s OCR details again later, call this endpoint with its <code>uniqueId</code> — it returns the <strong>exact same JSON format</strong> as <code>POST /api/documents</code>.
            </p>

            {/* Lined 1: cURL */}
            <div className="mb-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small fw-bold text-dark text-uppercase d-flex align-items-center gap-2" style={{ fontSize: '0.74rem' }}>
                  <span className="badge bg-dark rounded-pill">1</span> cURL Command (Pass uniqueId from Step 2)
                </span>
                <button
                  className="btn btn-sm btn-outline-danger fw-bold py-1 px-2.5"
                  style={{ fontSize: '0.74rem' }}
                  onClick={() => handleCopy('ocrUniqueCurl', `curl -X GET "http://localhost:8085/api/documents/unique/8f3c2e1a-7b4d-4c9a-9e12-5a6b7c8d9e0f" \\
  -H "Authorization: Bearer ${activeToken}"`)}
                >
                  <i className={`bi ${copiedId === 'ocrUniqueCurl' ? 'bi-check-lg text-success' : 'bi-clipboard'} me-1`}></i>
                  {copiedId === 'ocrUniqueCurl' ? 'Copied cURL!' : 'Copy cURL'}
                </button>
              </div>
              <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.78rem', overflowX: 'auto' }}>
                {`curl -X GET "http://localhost:8085/api/documents/unique/<UNIQUE_ID>" \\
  -H "Authorization: Bearer ${activeToken}"`}
              </pre>
            </div>

            {/* Lined 2: Input Format */}
            <div className="mb-3">
              <span className="small fw-bold text-dark text-uppercase d-flex align-items-center gap-2 mb-1" style={{ fontSize: '0.74rem' }}>
                <span className="badge bg-secondary rounded-pill">2</span> Input Format (Headers &amp; Path Parameter)
              </span>
              <pre className="p-3 bg-light rounded-3 border font-monospace small mb-0" style={{ fontSize: '0.75rem', whiteSpace: 'pre-wrap' }}>
                {`Method: POST → upload gives uniqueId  |  GET → fetch anytime using uniqueId
URL:    http://localhost:8085/api/documents/unique/{uniqueId}

Required Header:
  Authorization: Bearer <YOUR_JWT_TOKEN>   (or X-API-Key: kwy_...)

Path Parameter:
  uniqueId (Required): UUID returned in the "uniqueId" field of POST /api/documents`}
              </pre>
            </div>

            {/* Lined 3: Outputs */}
            <div>
              <span className="small fw-bold text-dark text-uppercase d-flex align-items-center gap-2 mb-2" style={{ fontSize: '0.74rem' }}>
                <span className="badge bg-success rounded-pill">3</span> Outputs (Exact Same Unified OCR JSON as POST /api/documents)
              </span>
              <div className="row g-3">
                <div className="col-lg-7">
                  <span className="small fw-bold text-success text-uppercase d-block mb-1" style={{ fontSize: '0.7rem' }}>
                    Success Output JSON (200 OK — Identical Schema)
                  </span>
                  <pre className="p-3 bg-light rounded-3 border font-monospace small mb-0 h-100" style={{ fontSize: '0.73rem' }}>
                    {`{
  "success": true,
  "id": 1042,
  "documentId": 1042,
  "uniqueId": "8f3c2e1a-7b4d-4c9a-9e12-5a6b7c8d9e0f",
  "fileName": "aadhaar_card.jpg",
  "fileType": "image/jpeg",
  "documentType": "AADHAR_CARD",
  "language": "eng",
  "status": "COMPLETED",
  "totalPages": 1,
  "confidence": 96.4,
  "requiresReview": false,
  "warnings": [],
  "processingTimeMs": 1240,
  "processingDuration": "1.24s",
  "extractedFields": {
    "id": "9876 5432 1098",
    "name": "Karthik Subramanian",
    "dob": "14/08/1988",
    "gender": "Male",
    "address": "42 Anna Nagar, Chennai, Tamil Nadu 600040",
    "documentType": "AADHAR_CARD"
  },
  "extractedText": "GOVERNMENT OF INDIA ... 9876 5432 1098 ...",
  "createdAt": "2026-11-18T14:55:10"
}`}
                  </pre>
                </div>
                <div className="col-lg-5">
                  <span className="small fw-bold text-danger text-uppercase d-block mb-1" style={{ fontSize: '0.7rem' }}>
                    Failure Output (401 / 404 JSON)
                  </span>
                  <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0 h-100" style={{ fontSize: '0.73rem' }}>
                    {`// 404 Not Found (Unknown uniqueId or different account)
{
  "status": 404,
  "error": "Not Found",
  "message": "Document not found with unique ID: <UNIQUE_ID>",
  "path": "/api/documents/unique/<UNIQUE_ID>"
}

// 401 Unauthorized (Missing/expired Bearer token)
{
  "status": 401,
  "error": "Unauthorized",
  "message": "Full authentication is required. Please obtain a Bearer token from POST /api/v1/auth/login."
}`}
                  </pre>
                </div>
              </div>
            </div>
          </div>

          {/* ==================================================================
              STEP 4: DIRECT STATELESS OCR APIS (EXACT SAME UNIFIED JSON RESPONSE)
              ================================================================== */}
          <div id="ocr-step-4" className="mb-3 d-flex align-items-center gap-2 flex-wrap" style={{ scrollMarginTop: '90px' }}>
            <span className="badge bg-secondary px-2 py-1 fw-bold" style={{ fontSize: '0.72rem' }}>STEP 4 (ALTERNATIVE) — STATELESS DIRECT OCR APIS</span>
            <span className="text-muted small">Do not save records to the database — return the <strong>exact same Unified OCR JSON</strong> (with <code>id: null</code>, <code>uniqueId: null</code>).</span>
          </div>

          <div className="row g-4">
            {/* Image to Text OCR */}
            <div className="col-lg-6">
              <div className="card h-100 border-0 shadow-sm p-4" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
                  <div className="d-flex align-items-center gap-2">
                    <span className="badge bg-danger px-2 py-1 font-monospace fw-bold">POST</span>
                    <span className="fw-bold font-monospace text-dark">/api/v1/convert/direct/image-to-text</span>
                  </div>
                  <span className="badge bg-success-subtle text-success border border-success-subtle font-monospace" style={{ fontSize: '0.68rem' }}>JSON Only</span>
                </div>
                <h5 className="fw-bold text-dark mb-1">Direct Image OCR</h5>
                <p className="text-secondary small mb-3">Extracts text &amp; KYC fields from images without saving to DB, returning the same unified JSON.</p>

                {/* 1. cURL */}
                <div className="mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="small fw-bold text-dark text-uppercase" style={{ fontSize: '0.68rem' }}>
                      <span className="badge bg-dark rounded-pill me-1">1</span> cURL Command
                    </span>
                    <button
                      className="btn btn-xs btn-outline-danger py-1 px-2 fw-semibold"
                      style={{ fontSize: '0.7rem' }}
                      onClick={() => handleCopy('imgTxtCurl', `curl -X POST "http://localhost:8085/api/v1/convert/direct/image-to-text?documentType=AUTO&language=eng" \\
  -H "Authorization: Bearer ${activeToken}" \\
  -F "files=@receipt.jpg"`)}
                    >
                      <i className={`bi ${copiedId === 'imgTxtCurl' ? 'bi-check-lg text-success' : 'bi-clipboard'} me-1`}></i>
                      {copiedId === 'imgTxtCurl' ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                  <pre className="p-2.5 bg-dark text-white rounded font-monospace small mb-0" style={{ fontSize: '0.74rem', overflowX: 'auto' }}>
                    {`curl -X POST "http://localhost:8085/api/v1/convert/direct/image-to-text?documentType=AUTO&language=eng" \\
  -H "Authorization: Bearer ${activeToken}" \\
  -F "files=@receipt.jpg"`}
                  </pre>
                </div>

                {/* 2. Input Format */}
                <div className="mb-3">
                  <span className="small fw-bold text-dark text-uppercase d-block mb-1" style={{ fontSize: '0.68rem' }}>
                    <span className="badge bg-secondary rounded-pill me-1">2</span> Input Format
                  </span>
                  <pre className="p-2.5 bg-light rounded border font-monospace small mb-0" style={{ fontSize: '0.72rem', whiteSpace: 'pre-wrap' }}>
                    {`Header:       Authorization: Bearer <YOUR_JWT_TOKEN>
Content-Type: multipart/form-data
Form Field:   files (or file) = [Image: .jpg, .jpeg, .png, .webp]
Query Params: documentType=AUTO|AADHAR_CARD|PAN_CARD|..., language=eng|tam|hin`}
                  </pre>
                </div>

                {/* 3. Outputs */}
                <div>
                  <span className="small fw-bold text-dark text-uppercase d-block mb-1" style={{ fontSize: '0.68rem' }}>
                    <span className="badge bg-success rounded-pill me-1">3</span> Outputs (Identical Unified OCR JSON)
                  </span>
                  <div className="mb-2">
                    <span className="small fw-bold text-success text-uppercase d-block" style={{ fontSize: '0.66rem' }}>Success Output (200 OK — JSON)</span>
                    <pre className="p-2 bg-light rounded border font-monospace small mb-0" style={{ fontSize: '0.71rem' }}>
                      {`{
  "success": true,
  "id": null,
  "documentId": null,
  "uniqueId": null,
  "fileName": "receipt.jpg",
  "fileType": "image/jpeg",
  "documentType": "INVOICE_BILL",
  "language": "eng",
  "status": "COMPLETED",
  "totalPages": 1,
  "confidence": 94.2,
  "requiresReview": false,
  "warnings": [],
  "processingTimeMs": 384,
  "processingDuration": "384ms",
  "extractedFields": { "documentType": "INVOICE_BILL", ... },
  "extractedText": "INVOICE #4092\\nTotal Amount: Rs. 14,500.00",
  "createdAt": "2026-11-18T14:55:10"
}`}
                    </pre>
                  </div>
                  <div>
                    <span className="small fw-bold text-danger text-uppercase d-block" style={{ fontSize: '0.66rem' }}>Failure Output (400 / 401)</span>
                    <pre className="p-2 bg-dark text-white rounded font-monospace small mb-0" style={{ fontSize: '0.72rem' }}>
                      {`{"status": 400, "error": "Bad Request", "message": "At least one image file is required for OCR."}`}
                    </pre>
                  </div>
                </div>
              </div>
            </div>

            {/* Scanned PDF OCR */}
            <div className="col-lg-6">
              <div className="card h-100 border-0 shadow-sm p-4" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
                  <div className="d-flex align-items-center gap-2">
                    <span className="badge bg-danger px-2 py-1 font-monospace fw-bold">POST</span>
                    <span className="fw-bold font-monospace text-dark">/api/v1/convert/direct/ocr</span>
                  </div>
                  <span className="badge bg-success-subtle text-success border border-success-subtle font-monospace" style={{ fontSize: '0.68rem' }}>JSON Only</span>
                </div>
                <h5 className="fw-bold text-dark mb-1">Direct PDF OCR</h5>
                <p className="text-secondary small mb-3">Extracts text &amp; KYC fields from text or scanned PDFs without saving to DB, returning the same unified JSON.</p>

                {/* 1. cURL */}
                <div className="mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="small fw-bold text-dark text-uppercase" style={{ fontSize: '0.68rem' }}>
                      <span className="badge bg-dark rounded-pill me-1">1</span> cURL Command
                    </span>
                    <button
                      className="btn btn-xs btn-outline-danger py-1 px-2 fw-semibold"
                      style={{ fontSize: '0.7rem' }}
                      onClick={() => handleCopy('scannedPdfOcrCurl', `curl -X POST "http://localhost:8085/api/v1/convert/direct/ocr?documentType=AUTO&language=eng" \\
  -H "Authorization: Bearer ${activeToken}" \\
  -F "file=@scanned.pdf"`)}
                    >
                      <i className={`bi ${copiedId === 'scannedPdfOcrCurl' ? 'bi-check-lg text-success' : 'bi-clipboard'} me-1`}></i>
                      {copiedId === 'scannedPdfOcrCurl' ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                  <pre className="p-2.5 bg-dark text-white rounded font-monospace small mb-0" style={{ fontSize: '0.74rem', overflowX: 'auto' }}>
                    {`curl -X POST "http://localhost:8085/api/v1/convert/direct/ocr?documentType=AUTO&language=eng" \\
  -H "Authorization: Bearer ${activeToken}" \\
  -F "file=@scanned.pdf"`}
                  </pre>
                </div>

                {/* 2. Input Format */}
                <div className="mb-3">
                  <span className="small fw-bold text-dark text-uppercase d-block mb-1" style={{ fontSize: '0.68rem' }}>
                    <span className="badge bg-secondary rounded-pill me-1">2</span> Input Format
                  </span>
                  <pre className="p-2.5 bg-light rounded border font-monospace small mb-0" style={{ fontSize: '0.72rem', whiteSpace: 'pre-wrap' }}>
                    {`Header:       Authorization: Bearer <YOUR_JWT_TOKEN>
Content-Type: multipart/form-data
Form Field:   file = [Binary PDF File: .pdf]
Query Params: documentType=AUTO|AADHAR_CARD|PAN_CARD|..., language=eng|tam|hin`}
                  </pre>
                </div>

                {/* 3. Outputs */}
                <div>
                  <span className="small fw-bold text-dark text-uppercase d-block mb-1" style={{ fontSize: '0.68rem' }}>
                    <span className="badge bg-success rounded-pill me-1">3</span> Outputs (Identical Unified OCR JSON)
                  </span>
                  <div className="mb-2">
                    <span className="small fw-bold text-success text-uppercase d-block" style={{ fontSize: '0.66rem' }}>Success Output (200 OK — JSON)</span>
                    <pre className="p-2 bg-light rounded border font-monospace small mb-0" style={{ fontSize: '0.71rem' }}>
                      {`{
  "success": true,
  "id": null,
  "documentId": null,
  "uniqueId": null,
  "fileName": "scanned.pdf",
  "fileType": "application/pdf",
  "documentType": "PAN_CARD",
  "language": "eng",
  "status": "COMPLETED",
  "totalPages": 1,
  "confidence": 97.8,
  "requiresReview": false,
  "warnings": [],
  "processingTimeMs": 1120,
  "processingDuration": "1.12s",
  "extractedFields": { "id": "ABCPD1234F", "documentType": "PAN_CARD", ... },
  "extractedText": "INCOME TAX DEPARTMENT ... ABCPD1234F",
  "createdAt": "2026-11-18T14:55:10"
}`}
                    </pre>
                  </div>
                  <div>
                    <span className="small fw-bold text-danger text-uppercase d-block" style={{ fontSize: '0.66rem' }}>Failure Output (400 / 401)</span>
                    <pre className="p-2 bg-dark text-white rounded font-monospace small mb-0" style={{ fontSize: '0.72rem' }}>
                      {`{"status": 400, "error": "Bad Request", "message": "PDF file is required and cannot be empty."}`}
                    </pre>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          SECTION 3: AUTHENTICATION & LIVE TOKENS
          ====================================================================== */}
      {activeTab === 'auth' && (
        <div>
          <div className="card border shadow-sm mb-4 bg-white" style={{ borderRadius: '16px', borderColor: '#e2e8f0' }}>
            <div className="p-4">
              <div className="row align-items-center g-4">
                <div className="col-lg-6">
                  <div className="d-flex align-items-center gap-2 mb-2 flex-wrap">
                    <span className="badge rounded-pill px-3 py-1 font-monospace fw-bold" style={{ backgroundColor: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', fontSize: '0.72rem' }}>
                      <i className="bi bi-key-fill me-1"></i>DUAL AUTHENTICATION SUPPORTED
                    </span>
                    <span className="badge rounded-pill px-3 py-1 font-monospace" style={{ backgroundColor: '#f8fafc', color: '#475569', border: '1px solid #e2e8f0', fontSize: '0.72rem' }}>
                      ZERO PERMISSION DIFFERENCE
                    </span>
                  </div>
                  <h3 className="fw-bolder text-dark mb-2" style={{ letterSpacing: '-0.02em' }}>
                    Universal Bearer Token Architecture
                  </h3>
                  <p className="text-secondary small mb-3" style={{ lineHeight: '1.6' }}>
                    Every API endpoint across the Kuwy ecosystem (all 20+ Converter Tools, Identity OCR & KYC APIs, and Data Utilities) is strictly secured with RFC 6750 <strong>JWT Bearer Token</strong> authentication. Once authenticated, passing <code>Authorization: Bearer &lt;token&gt;</code> grants 100% full access to every API with per-user data isolation and auditing.
                  </p>

                  <div className="p-3 rounded-3 mb-3 border bg-light shadow-xs" style={{ borderColor: '#e2e8f0' }}>
                    <div className="row g-2 align-items-center">
                      <div className="col-sm-5">
                        <label className="form-label text-dark fw-semibold mb-1" style={{ fontSize: '0.75rem' }}>Email ID:</label>
                        <input
                          type="email"
                          className="form-control form-control-sm bg-white text-dark border"
                          style={{ borderColor: '#cbd5e1' }}
                          value={authEmail}
                          onChange={(e) => setAuthEmail(e.target.value)}
                        />
                      </div>
                      <div className="col-sm-4">
                        <label className="form-label text-dark fw-semibold mb-1" style={{ fontSize: '0.75rem' }}>Password:</label>
                        <input
                          type="password"
                          className="form-control form-control-sm bg-white text-dark border"
                          style={{ borderColor: '#cbd5e1' }}
                          value={authPassword}
                          onChange={(e) => setAuthPassword(e.target.value)}
                        />
                      </div>
                      <div className="col-sm-3 d-flex align-items-end pt-3">
                        <button
                          className="btn btn-sm btn-primary w-100 fw-bold"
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

                  <div className="d-flex gap-3 text-secondary small flex-wrap" style={{ fontSize: '0.78rem' }}>
                    <div><strong className="text-dark">Auth Note:</strong> Sign in with your registered Kuwy account email and password to mint a scoped JWT Bearer token.</div>
                  </div>
                </div>

                <div className="col-lg-6">
                  <div className="p-3 rounded-3" style={{ backgroundColor: '#0f172a', border: '1px solid #1e293b' }}>
                    <div className="d-flex justify-content-between align-items-center mb-2 pb-2 border-bottom" style={{ borderColor: '#1e293b' }}>
                      <div className="d-flex align-items-center gap-1.5">
                        <span className="rounded-circle d-inline-block" style={{ width: '10px', height: '10px', backgroundColor: '#ef4444' }}></span>
                        <span className="rounded-circle d-inline-block" style={{ width: '10px', height: '10px', backgroundColor: '#f59e0b' }}></span>
                        <span className="rounded-circle d-inline-block" style={{ width: '10px', height: '10px', backgroundColor: '#10b981' }}></span>
                        <span className="small text-uppercase fw-bold text-slate-300 ms-2 font-monospace" style={{ fontSize: '0.72rem', letterSpacing: '0.04em' }}>
                          Active Bearer Token (Ready for All APIs)
                        </span>
                      </div>
                      <button
                        className="btn btn-xs btn-outline-light py-1 px-2 rounded-pill fw-semibold"
                        style={{ fontSize: '0.72rem' }}
                        onClick={() => handleCopy('activeToken', activeToken)}
                      >
                        <i className={`bi ${copiedId === 'activeToken' ? 'bi-check-lg text-success' : 'bi-clipboard'} me-1`}></i>
                        <span>{copiedId === 'activeToken' ? 'Copied!' : 'Copy Token'}</span>
                      </button>
                    </div>

                    <div
                      className="font-monospace text-info small p-2 rounded"
                      style={{ fontSize: '0.72rem', wordBreak: 'break-all', maxHeight: '110px', overflowY: 'auto', backgroundColor: '#020617', border: '1px solid #1e293b' }}
                    >
                      {activeToken}
                    </div>

                    <div className="mt-2 text-slate-400 small" style={{ fontSize: '0.72rem' }}>
                      <i className="bi bi-info-circle text-primary me-1"></i>
                      Pass this token in HTTP header <code>Authorization: Bearer &lt;token&gt;</code> to call any converter or OCR endpoint.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Auth Endpoints with VISIBLE cURLs */}
          <div className="row g-3">
            <div className="col-lg-6">
              <div className="card h-100 border-0 shadow-sm p-3" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                <div className="d-flex align-items-center gap-2 mb-2">
                  <span className="badge bg-success px-2 py-1 font-monospace fw-bold">POST</span>
                  <span className="fw-bold font-monospace text-dark">/api/v1/auth/login</span>
                </div>
                <p className="text-secondary small mb-2">Authenticate and obtain a JWT bearer token.</p>

                <div className="row g-2 mb-2">
                  <div className="col-6">
                    <span className="small fw-bold text-muted text-uppercase d-block" style={{ fontSize: '0.68rem' }}>Success (200 OK)</span>
                    <pre className="p-2 bg-light rounded border font-monospace small mb-0" style={{ fontSize: '0.7rem' }}>
                      {`{"token":"eyJ0e...","user":{"email":"demo@kuwy.in"}}`}
                    </pre>
                  </div>
                  <div className="col-6">
                    <span className="small fw-bold text-danger text-uppercase d-block" style={{ fontSize: '0.68rem' }}>Failure (401 Unauthorized)</span>
                    <pre className="p-2 bg-light rounded border font-monospace small mb-0" style={{ fontSize: '0.7rem' }}>
                      {`{"status":401,"error":"Invalid credentials"}`}
                    </pre>
                  </div>
                </div>

                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.68rem' }}>cURL Command</span>
                  <button
                    className="btn btn-xs btn-outline-danger py-1 px-2 fw-semibold"
                    style={{ fontSize: '0.7rem' }}
                    onClick={() => handleCopy('loginCurl', `curl -X POST "http://localhost:8085/api/v1/auth/login" \\
  -H "Content-Type: application/json" \\
  -d '{"email":"<YOUR_EMAIL>","password":"<YOUR_PASSWORD>"}'`)}
                  >
                    <i className="bi bi-clipboard me-1"></i> Copy
                  </button>
                </div>
                <pre className="p-2 bg-dark text-white rounded font-monospace small mb-0" style={{ fontSize: '0.74rem' }}>
                  {`curl -X POST "http://localhost:8085/api/v1/auth/login" \\
  -H "Content-Type: application/json" \\
  -d '{"email":"<YOUR_EMAIL>","password":"<YOUR_PASSWORD>"}'`}
                </pre>
              </div>
            </div>

            <div className="col-lg-6">
              <div className="card h-100 border-0 shadow-sm p-3" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                <div className="d-flex align-items-center gap-2 mb-2">
                  <span className="badge bg-primary px-2 py-1 font-monospace fw-bold">GET</span>
                  <span className="fw-bold font-monospace text-dark">/api/v1/auth/me</span>
                </div>
                <p className="text-secondary small mb-2">Fetch details of the currently authenticated user.</p>

                <div className="row g-2 mb-2">
                  <div className="col-6">
                    <span className="small fw-bold text-muted text-uppercase d-block" style={{ fontSize: '0.68rem' }}>Success (200 OK)</span>
                    <pre className="p-2 bg-light rounded border font-monospace small mb-0" style={{ fontSize: '0.7rem' }}>
                      {`{"id":1,"name":"Kuwy User","email":"demo@kuwy.in"}`}
                    </pre>
                  </div>
                  <div className="col-6">
                    <span className="small fw-bold text-danger text-uppercase d-block" style={{ fontSize: '0.68rem' }}>Failure (401 Unauthorized)</span>
                    <pre className="p-2 bg-light rounded border font-monospace small mb-0" style={{ fontSize: '0.7rem' }}>
                      {`{"status":401,"error":"Token expired"}`}
                    </pre>
                  </div>
                </div>

                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.68rem' }}>cURL Command</span>
                  <button
                    className="btn btn-xs btn-outline-danger py-1 px-2 fw-semibold"
                    style={{ fontSize: '0.7rem' }}
                    onClick={() => handleCopy('meCurl', `curl -X GET "http://localhost:8085/api/v1/auth/me" \\
  -H "Authorization: Bearer ${activeToken}"`)}
                  >
                    <i className="bi bi-clipboard me-1"></i> Copy
                  </button>
                </div>
                <pre className="p-2 bg-dark text-white rounded font-monospace small mb-0" style={{ fontSize: '0.74rem' }}>
                  {`curl -X GET "http://localhost:8085/api/v1/auth/me" \\
  -H "Authorization: Bearer ${activeToken}"`}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// HELPER CODE SNIPPET GENERATOR FOR MOBILE (DEFAULT cURL)
// ============================================================================
function getMobileCodeSnippet(lang: 'curl' | 'swift' | 'kotlin' | 'flutter' | 'reactnative'): string {
  switch (lang) {
    case 'curl':
      return `# ================================================================
# KUWY API cURL CHEAT SHEET - UNIVERSAL BEARER TOKEN OR API KEY
# ================================================================
# Universal Auth: Pass 'Authorization: Bearer <token>' to hit EVERY API!

# 1. Convert Word (.docx) to PDF (Using Bearer Token)
curl -X POST "http://localhost:8085/api/v1/convert/direct/word-to-pdf" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "file=@sample.docx" \\
  -o converted.pdf

# 2. Extract Document OCR Identity in 1 Call (Returns uniqueId + Full OCR JSON)
curl -X POST "http://localhost:8085/api/documents" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "file=@aadhaar_card.jpg" \\
  -F "documentType=AADHAR_CARD" \\
  -F "language=eng"

# 3. Fetch Same Document OCR Details Using uniqueId (Returns Exact Same JSON)
curl -X GET "http://localhost:8085/api/documents/unique/<UNIQUE_ID>" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>"

# 4. Combine multiple images into a single PDF
curl -X POST "http://localhost:8085/api/v1/convert/direct/image-to-pdf" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "files=@photo1.jpg" \\
  -F "files=@photo2.png" \\
  -o combined.pdf

# 5. Compress PDF file size
curl -X POST "http://localhost:8085/api/v1/convert/direct/compress-pdf?targetSizeKb=500" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "file=@large.pdf" \\
  -o compressed.pdf

# 6. Merge multiple PDFs into one
curl -X POST "http://localhost:8085/api/v1/convert/direct/merge" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "files=@part1.pdf" \\
  -F "files=@part2.pdf" \\
  -o merged.pdf

# 7. Extract text via direct OCR (Unified JSON)
curl -X POST "http://localhost:8085/api/v1/convert/direct/image-to-text?language=eng" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "files=@receipt.jpg"

# Mandatory Header for All Requests:
# -H "Authorization: Bearer <YOUR_JWT_TOKEN>"`;

    case 'swift':
      return `// Swift 5.5+ (iOS 15+) using async/await & URLSession
import Foundation

class KuwyApiClient {
    static let shared = KuwyApiClient()
    private let baseURL = "http://localhost:8085"
    // Universal Token: Valid for both Converter APIs and Document OCR APIs
    private var bearerToken = "<YOUR_JWT_TOKEN>"

    func convertWordToPDF(fileURL: URL) async throws -> URL {
        let endpoint = URL(string: "\\(baseURL)/api/v1/convert/direct/word-to-pdf")!
        var request = URLRequest(url: endpoint)
        request.httpMethod = "POST"
        request.setValue("Bearer \\(bearerToken)", forHTTPHeaderField: "Authorization")
        
        let boundary = UUID().uuidString
        request.setValue("multipart/form-data; boundary=\\(boundary)", forHTTPHeaderField: "Content-Type")
        
        var body = Data()
        body.append("--\\(boundary)\\r\\n".data(using: .utf8)!)
        body.append("Content-Disposition: form-data; name=\\"file\\"; filename=\\"\\(fileURL.lastPathComponent)\\"\\r\\n".data(using: .utf8)!)
        body.append("Content-Type: application/vnd.openxmlformats-officedocument.wordprocessingml.document\\r\\n\\r\\n".data(using: .utf8)!)
        body.append(try Data(contentsOf: fileURL))
        body.append("\\r\\n--\\(boundary)--\\r\\n".data(using: .utf8)!)
        
        let (tempLocalURL, response) = try await URLSession.shared.download(for: request)
        guard let httpResponse = response as? HTTPURLResponse, (200...299).contains(httpResponse.statusCode) else {
            throw URLError(.badServerResponse)
        }
        
        let destURL = FileManager.default.temporaryDirectory.appendingPathComponent("converted.pdf")
        try? FileManager.default.removeItem(at: destURL)
        try FileManager.default.moveItem(at: tempLocalURL, to: destURL)
        return destURL
    }
}`;

    case 'kotlin':
      return `// Android Kotlin using OkHttp 4+
package com.kuwy.mobile

import okhttp3.*
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.RequestBody.Companion.asRequestBody
import java.io.File
import java.io.IOException

class KuwyApiClient(private val client: OkHttpClient = OkHttpClient()) {
    private val baseUrl = "http://10.0.2.2:8085" // 10.0.2.2 for Android Emulator, or your server IP
    // Universal Token: Valid for both Converter APIs and Document OCR APIs
    private val bearerToken = "<YOUR_JWT_TOKEN>"

    fun convertWordToPdf(inputFile: File, outputFile: File, callback: (Result<File>) -> Unit) {
        val requestBody = MultipartBody.Builder()
            .setType(MultipartBody.FORM)
            .addFormDataPart(
                "file",
                inputFile.name,
                inputFile.asRequestBody("application/octet-stream".toMediaTypeOrNull())
            )
            .build()

        val request = Request.Builder()
            .url(baseUrl + "/api/v1/convert/direct/word-to-pdf")
            .addHeader("Authorization", "Bearer " + bearerToken)
            .post(requestBody)
            .build()

        client.newCall(request).enqueue(object : Callback {
            override fun onFailure(call: Call, e: IOException) {
                callback(Result.failure(e))
            }

            override fun onResponse(call: Call, response: Response) {
                if (!response.isSuccessful) {
                    callback(Result.failure(IOException("Server error: " + response.code)))
                    return
                }
                response.body?.byteStream()?.use { input ->
                    outputFile.outputStream().use { output ->
                        input.copyTo(output)
                    }
                }
                callback(Result.success(outputFile))
            }
        })
    }
}`;

    case 'flutter':
      return `// Flutter / Dart using Dio
import 'dart:io';
import 'package:dio/dio.dart';
import 'package:path_provider/path_provider.dart';

class KuwyApiClient {
  // Universal Token: Valid for both Converter APIs and Document OCR APIs
  final Dio _dio = Dio(BaseOptions(
    baseUrl: 'http://10.0.2.2:8085',
    headers: {
      'Authorization': 'Bearer <YOUR_JWT_TOKEN>',
    },
  ));

  Future<File> convertWordToPdf(File docxFile) async {
    final formData = FormData.fromMap({
      'file': await MultipartFile.fromFile(
        docxFile.path,
        filename: docxFile.path.split('/').last,
      ),
    });

    final tempDir = await getTemporaryDirectory();
    final savePath = tempDir.path + '/converted_' + DateTime.now().millisecondsSinceEpoch.toString() + '.pdf';

    final response = await _dio.post(
      '/api/v1/convert/direct/word-to-pdf',
      data: formData,
      options: Options(responseType: ResponseType.bytes),
    );

    final pdfFile = File(savePath);
    await pdfFile.writeAsBytes(response.data);
    return pdfFile;
  }
}`;

    case 'reactnative':
      return `// React Native / Expo with FileSystem
import * as FileSystem from 'expo-file-system';

const BASE_URL = 'http://localhost:8085';
// Universal Token: Valid for both Converter APIs and Document OCR APIs
const BEARER_TOKEN = '<YOUR_JWT_TOKEN>';

export async function convertWordToPdf(localFileUri, outputFilename = 'converted.pdf') {
  const uploadUrl = BASE_URL + '/api/v1/convert/direct/word-to-pdf';
  const downloadTarget = FileSystem.documentDirectory + outputFilename;

  const response = await FileSystem.uploadAsync(uploadUrl, localFileUri, {
    fieldName: 'file',
    httpMethod: 'POST',
    uploadType: FileSystem.FileSystemUploadType.MULTIPART,
    headers: {
      'Authorization': 'Bearer ' + BEARER_TOKEN,
    },
  });

  if (response.status === 200) {
    return downloadTarget;
  } else {
    throw new Error('Conversion failed with status: ' + response.status);
  }
}`;
  }
}

// ============================================================================
// ALL 25 CONVERTER TOOLS DEFINITIONS (CATEGORIZED WITH INPUT, OUTPUT & FAILURE)
// ============================================================================
const ALL_CONVERTERS = [
  // 1. Format Converters
  {
    id: 'word-to-pdf',
    category: 'documents',
    name: 'Word to PDF',
    desc: 'Converts DOCX and DOC documents into high-fidelity searchable PDF files.',
    endpoint: '/api/v1/convert/direct/word-to-pdf',
    method: 'POST',
    contentType: 'multipart/form-data',
    field: 'file',
    accepts: '.docx, .doc',
    returns: 'application/pdf',
    inputSpec: `Field 'file': [Binary Word File (.docx or .doc)]`,
    successResponse: `HTTP/1.1 200 OK\nContent-Type: application/pdf\nContent-Disposition: attachment; filename="document.pdf"`,
    failureResponse: `HTTP/1.1 400 Bad Request\n{\n  "status": 400,\n  "error": "Bad Request",\n  "message": "Invalid file format. Word converter only accepts .docx or .doc files."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/word-to-pdf" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "file=@sample.docx" \\
  -o converted.pdf`,
  },
  {
    id: 'image-to-pdf',
    category: 'documents',
    name: 'Image to PDF',
    desc: 'Combines one or multiple JPG, PNG, and WebP images into a single formatted PDF document.',
    endpoint: '/api/v1/convert/direct/image-to-pdf',
    method: 'POST',
    contentType: 'multipart/form-data',
    field: 'files',
    accepts: '.jpg, .png, .webp',
    returns: 'application/pdf',
    inputSpec: `Field 'files': [One or multiple image binary files]`,
    successResponse: `HTTP/1.1 200 OK\nContent-Type: application/pdf\nContent-Disposition: attachment; filename="converted_images.pdf"`,
    failureResponse: `HTTP/1.1 400 Bad Request\n{\n  "status": 400,\n  "error": "Bad Request",\n  "message": "At least one image file (JPG, PNG, WebP) is required."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/image-to-pdf" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "files=@page1.jpg" \\
  -F "files=@page2.png" \\
  -o combined.pdf`,
  },
  {
    id: 'pdf-to-images',
    category: 'documents',
    name: 'PDF to Images',
    desc: 'Renders PDF pages into crisp JPEG images (or a ZIP archive for multi-page documents).',
    endpoint: '/api/v1/convert/direct/pdf-to-images',
    method: 'POST',
    contentType: 'multipart/form-data',
    field: 'file',
    accepts: '.pdf',
    params: 'format=jpg, dpi=150',
    returns: 'image/jpeg or zip',
    inputSpec: `Field 'file': [Binary PDF File]\nQuery param 'format': jpg | png\nQuery param 'dpi': 72 to 300`,
    successResponse: `HTTP/1.1 200 OK\nContent-Type: application/zip (or image/jpeg)\nContent-Disposition: attachment; filename="output_images.zip"`,
    failureResponse: `HTTP/1.1 400 Bad Request\n{\n  "status": 400,\n  "error": "Bad Request",\n  "message": "PDF file is required and cannot be empty."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/pdf-to-images?format=jpg&dpi=150" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "file=@document.pdf" \\
  -o output_images.zip`,
  },
  {
    id: 'html-to-pdf',
    category: 'documents',
    name: 'HTML to PDF',
    desc: 'Converts HTML code snippets or uploaded HTML documents directly into formatted PDF pages.',
    endpoint: '/api/v1/convert/direct/html-to-pdf',
    method: 'POST',
    contentType: 'multipart/form-data',
    field: 'file (or param: html)',
    accepts: '.html or text',
    returns: 'application/pdf',
    inputSpec: `Field 'file': [Binary HTML File]\nOR param 'html': "<html><body><h1>Hello</h1></body></html>"`,
    successResponse: `HTTP/1.1 200 OK\nContent-Type: application/pdf\nContent-Disposition: attachment; filename="html_converted.pdf"`,
    failureResponse: `HTTP/1.1 400 Bad Request\n{\n  "status": 400,\n  "error": "Bad Request",\n  "message": "Either an HTML file or 'html' text parameter must be provided."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/html-to-pdf" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "file=@invoice.html" \\
  -o invoice.pdf`,
  },

  // 2. Optimization & Compression
  {
    id: 'compress-pdf',
    category: 'optimization',
    name: 'Compress PDF',
    desc: 'Optimizes embedded raster images and compresses streams to reduce PDF file size.',
    endpoint: '/api/v1/convert/direct/compress-pdf',
    method: 'POST',
    contentType: 'multipart/form-data',
    field: 'file',
    accepts: '.pdf',
    params: 'targetSizeKb (optional)',
    returns: 'application/pdf',
    inputSpec: `Field 'file': [Binary PDF File]\nQuery param 'targetSizeKb': e.g. 500 (optional)`,
    successResponse: `HTTP/1.1 200 OK\nContent-Type: application/pdf\nContent-Disposition: attachment; filename="compressed_doc.pdf"`,
    failureResponse: `HTTP/1.1 400 Bad Request\n{\n  "status": 400,\n  "error": "Bad Request",\n  "message": "PDF file is required for compression."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/compress-pdf?targetSizeKb=500" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "file=@large.pdf" \\
  -o compressed.pdf`,
  },
  {
    id: 'compress-image',
    category: 'optimization',
    name: 'Compress Image',
    desc: 'Compresses JPG, PNG, and WebP images with adjustable quality or target file size.',
    endpoint: '/api/v1/convert/direct/compress-image',
    method: 'POST',
    contentType: 'multipart/form-data',
    field: 'files',
    accepts: '.jpg, .png, .webp',
    params: 'quality (0.1 to 1.0)',
    returns: 'image/jpeg or zip',
    inputSpec: `Field 'files': [One or multiple image files]\nQuery param 'quality': 0.1 to 1.0 (default 0.7)`,
    successResponse: `HTTP/1.1 200 OK\nContent-Type: image/jpeg (or zip)\nContent-Disposition: attachment; filename="compressed_photo.jpg"`,
    failureResponse: `HTTP/1.1 400 Bad Request\n{\n  "status": 400,\n  "error": "Bad Request",\n  "message": "At least one image file is required for compression."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/compress-image?quality=0.7" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "files=@photo.jpg" \\
  -o compressed.jpg`,
  },

  // 3. Page Tools & Organization
  {
    id: 'merge-pdf',
    category: 'pages',
    name: 'Merge PDF',
    desc: 'Merges multiple separate PDF files into a single continuous unified document.',
    endpoint: '/api/v1/convert/direct/merge',
    method: 'POST',
    contentType: 'multipart/form-data',
    field: 'files',
    accepts: 'multiple .pdf',
    returns: 'application/pdf',
    inputSpec: `Field 'files': [At least two binary PDF files]`,
    successResponse: `HTTP/1.1 200 OK\nContent-Type: application/pdf\nContent-Disposition: attachment; filename="merged_document.pdf"`,
    failureResponse: `HTTP/1.1 400 Bad Request\n{\n  "status": 400,\n  "error": "Bad Request",\n  "message": "At least two PDF files are required for merging."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/merge" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "files=@part1.pdf" \\
  -F "files=@part2.pdf" \\
  -o merged.pdf`,
  },
  {
    id: 'split-pdf',
    category: 'pages',
    name: 'Split PDF',
    desc: 'Splits a PDF by page ranges (e.g. 1-3, 4-5) or extracts single pages.',
    endpoint: '/api/v1/convert/direct/split',
    method: 'POST',
    contentType: 'multipart/form-data',
    field: 'file',
    accepts: '.pdf',
    params: 'ranges="1-2,3-5"',
    returns: 'application/pdf or zip',
    inputSpec: `Field 'file': [Binary PDF File]\nQuery param 'ranges': e.g. "1-2,3-5"`,
    successResponse: `HTTP/1.1 200 OK\nContent-Type: application/zip\nContent-Disposition: attachment; filename="split_documents.zip"`,
    failureResponse: `HTTP/1.1 400 Bad Request\n{\n  "status": 400,\n  "error": "Bad Request",\n  "message": "Parameter 'ranges' is required (e.g. '1-3,4-5')."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/split?ranges=1-2,3-5" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "file=@document.pdf" \\
  -o split_documents.zip`,
  },
  {
    id: 'crop-pdf',
    category: 'pages',
    name: 'Crop PDF',
    desc: 'Trims margins and resizes bounding boxes on all or targeted PDF pages.',
    endpoint: '/api/v1/convert/direct/crop',
    method: 'POST',
    contentType: 'multipart/form-data',
    field: 'file',
    accepts: '.pdf',
    params: 'top, bottom, left, right',
    returns: 'application/pdf',
    inputSpec: `Field 'file': [Binary PDF File]\nQuery params: top=20&bottom=20&left=20&right=20`,
    successResponse: `HTTP/1.1 200 OK\nContent-Type: application/pdf\nContent-Disposition: attachment; filename="cropped.pdf"`,
    failureResponse: `HTTP/1.1 400 Bad Request\n{\n  "status": 400,\n  "error": "Bad Request",\n  "message": "PDF file is required and cannot be empty."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/crop?top=20&bottom=20&left=20&right=20" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "file=@document.pdf" \\
  -o cropped.pdf`,
  },
  {
    id: 'rotate-pdf',
    category: 'pages',
    name: 'Rotate PDF',
    desc: 'Rotates PDF pages by 90, 180, or 270 degrees clockwise.',
    endpoint: '/api/v1/convert/direct/rotate',
    method: 'POST',
    contentType: 'multipart/form-data',
    field: 'file',
    accepts: '.pdf',
    params: 'degrees=90',
    returns: 'application/pdf',
    inputSpec: `Field 'file': [Binary PDF File]\nQuery param 'degrees': 90 | 180 | 270`,
    successResponse: `HTTP/1.1 200 OK\nContent-Type: application/pdf\nContent-Disposition: attachment; filename="rotated_90_document.pdf"`,
    failureResponse: `HTTP/1.1 400 Bad Request\n{\n  "status": 400,\n  "error": "Bad Request",\n  "message": "PDF file is required and cannot be empty."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/rotate?degrees=90" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "file=@document.pdf" \\
  -o rotated.pdf`,
  },
  {
    id: 'delete-pages',
    category: 'pages',
    name: 'Delete PDF Pages',
    desc: 'Removes specific pages from a PDF document by 1-based page numbers.',
    endpoint: '/api/v1/convert/direct/delete-pages',
    method: 'POST',
    contentType: 'multipart/form-data',
    field: 'file',
    accepts: '.pdf',
    params: 'pages="2,4"',
    returns: 'application/pdf',
    inputSpec: `Field 'file': [Binary PDF File]\nQuery param 'pages': "2,4"`,
    successResponse: `HTTP/1.1 200 OK\nContent-Type: application/pdf\nContent-Disposition: attachment; filename="deleted_pages.pdf"`,
    failureResponse: `HTTP/1.1 400 Bad Request\n{\n  "status": 400,\n  "error": "Bad Request",\n  "message": "Parameter 'pages' is required to delete pages (e.g. 2,4)."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/delete-pages?pages=2,4" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "file=@document.pdf" \\
  -o pages_deleted.pdf`,
  },
  {
    id: 'extract-pages',
    category: 'pages',
    name: 'Extract PDF Pages',
    desc: 'Pulls out specific pages to construct a new trimmed PDF document.',
    endpoint: '/api/v1/convert/direct/extract-pages',
    method: 'POST',
    contentType: 'multipart/form-data',
    field: 'file',
    accepts: '.pdf',
    params: 'pages="1,3,5"',
    returns: 'application/pdf',
    inputSpec: `Field 'file': [Binary PDF File]\nQuery param 'pages': "1,3,5"`,
    successResponse: `HTTP/1.1 200 OK\nContent-Type: application/pdf\nContent-Disposition: attachment; filename="extracted_pages.pdf"`,
    failureResponse: `HTTP/1.1 400 Bad Request\n{\n  "status": 400,\n  "error": "Bad Request",\n  "message": "Parameter 'pages' is required to extract pages (e.g. 1,3,5)."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/extract-pages?pages=1,3,5" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "file=@document.pdf" \\
  -o extracted.pdf`,
  },
  {
    id: 'organize-pdf',
    category: 'pages',
    name: 'Organize / Reorder PDF',
    desc: 'Re-arranges page sequence order according to a specified sequence array.',
    endpoint: '/api/v1/convert/direct/organize',
    method: 'POST',
    contentType: 'multipart/form-data',
    field: 'file',
    accepts: '.pdf',
    params: 'order="3,1,2"',
    returns: 'application/pdf',
    inputSpec: `Field 'file': [Binary PDF File]\nQuery param 'order': "3,1,2"`,
    successResponse: `HTTP/1.1 200 OK\nContent-Type: application/pdf\nContent-Disposition: attachment; filename="organized.pdf"`,
    failureResponse: `HTTP/1.1 400 Bad Request\n{\n  "status": 400,\n  "error": "Bad Request",\n  "message": "Parameter 'order' is required to re-arrange pages (e.g. '3,1,2')."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/organize?order=3,1,2" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "file=@document.pdf" \\
  -o reordered.pdf`,
  },

  // 4. Security & Annotations
  {
    id: 'protect-pdf',
    category: 'security',
    name: 'Protect PDF (Password)',
    desc: 'Encrypts a PDF with standard AES user password protection.',
    endpoint: '/api/v1/convert/direct/protect',
    method: 'POST',
    contentType: 'multipart/form-data',
    field: 'file',
    accepts: '.pdf',
    params: 'password="Secret123"',
    returns: 'application/pdf',
    inputSpec: `Field 'file': [Binary PDF File]\nQuery param 'password': "YourSecretPassword"`,
    successResponse: `HTTP/1.1 200 OK\nContent-Type: application/pdf\nContent-Disposition: attachment; filename="protected.pdf"`,
    failureResponse: `HTTP/1.1 400 Bad Request\n{\n  "status": 400,\n  "error": "Bad Request",\n  "message": "Password is required to encrypt and protect the PDF."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/protect?password=KuwyPass123" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "file=@document.pdf" \\
  -o protected.pdf`,
  },
  {
    id: 'unlock-pdf',
    category: 'security',
    name: 'Unlock PDF',
    desc: 'Removes password protection and security restrictions from an encrypted PDF.',
    endpoint: '/api/v1/convert/direct/unlock',
    method: 'POST',
    contentType: 'multipart/form-data',
    field: 'file',
    accepts: '.pdf',
    params: 'password="Secret123"',
    returns: 'application/pdf',
    inputSpec: `Field 'file': [Encrypted PDF File]\nQuery param 'password': "CurrentPassword"`,
    successResponse: `HTTP/1.1 200 OK\nContent-Type: application/pdf\nContent-Disposition: attachment; filename="unlocked.pdf"`,
    failureResponse: `HTTP/1.1 400 Bad Request\n{\n  "status": 400,\n  "error": "Bad Request",\n  "message": "Password is required to decrypt and unlock the PDF."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/unlock?password=KuwyPass123" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "file=@protected.pdf" \\
  -o unlocked.pdf`,
  },
  {
    id: 'watermark-pdf',
    category: 'security',
    name: 'Watermark PDF',
    desc: 'Overlays a semi-transparent text watermark across every page of a PDF.',
    endpoint: '/api/v1/convert/direct/watermark',
    method: 'POST',
    contentType: 'multipart/form-data',
    field: 'file',
    accepts: '.pdf',
    params: 'text="CONFIDENTIAL"',
    returns: 'application/pdf',
    inputSpec: `Field 'file': [Binary PDF File]\nQuery param 'text': "CONFIDENTIAL"`,
    successResponse: `HTTP/1.1 200 OK\nContent-Type: application/pdf\nContent-Disposition: attachment; filename="watermarked.pdf"`,
    failureResponse: `HTTP/1.1 400 Bad Request\n{\n  "status": 400,\n  "error": "Bad Request",\n  "message": "Watermark text is required."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/watermark?text=CONFIDENTIAL" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "file=@document.pdf" \\
  -o watermarked.pdf`,
  },
  {
    id: 'page-numbers',
    category: 'security',
    name: 'Add Page Numbers',
    desc: 'Stamps dynamic page numbers (e.g. Page 1 of 5) at the bottom or top of each page.',
    endpoint: '/api/v1/convert/direct/page-numbers',
    method: 'POST',
    contentType: 'multipart/form-data',
    field: 'file',
    accepts: '.pdf',
    params: 'position=bottom-right',
    returns: 'application/pdf',
    inputSpec: `Field 'file': [Binary PDF File]\nQuery param 'position': "BOTTOM_CENTER" | "BOTTOM_RIGHT"`,
    successResponse: `HTTP/1.1 200 OK\nContent-Type: application/pdf\nContent-Disposition: attachment; filename="numbered.pdf"`,
    failureResponse: `HTTP/1.1 400 Bad Request\n{\n  "status": 400,\n  "error": "Bad Request",\n  "message": "PDF file is required and cannot be empty."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/page-numbers?position=bottom-right" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "file=@document.pdf" \\
  -o numbered.pdf`,
  },
  {
    id: 'edit-pdf',
    category: 'security',
    name: 'Edit PDF Annotations',
    desc: 'Stamps text, notes, or annotations at specified x, y coordinate offsets.',
    endpoint: '/api/v1/convert/direct/edit-pdf',
    method: 'POST',
    contentType: 'multipart/form-data',
    field: 'file',
    accepts: '.pdf',
    params: 'text, x, y, fontSize, color',
    returns: 'application/pdf',
    inputSpec: `Field 'file': [Binary PDF File]\nQuery params: text=APPROVED&x=50&y=720&fontSize=16&color=%230055ff`,
    successResponse: `HTTP/1.1 200 OK\nContent-Type: application/pdf\nContent-Disposition: attachment; filename="edited.pdf"`,
    failureResponse: `HTTP/1.1 400 Bad Request\n{\n  "status": 400,\n  "error": "Bad Request",\n  "message": "Text content is required for editing PDF."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/edit-pdf?text=APPROVED&x=50&y=720&fontSize=16&color=%230055ff" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -F "file=@document.pdf" \\
  -o edited.pdf`,
  },

  // 5. Developer Data Converters
  {
    id: 'json-to-csv',
    category: 'data',
    name: 'JSON to CSV Converter',
    desc: 'Converts arrays of JSON objects into tabular comma-separated values (CSV) with automatic header detection.',
    endpoint: '/api/v1/converters/json-to-csv',
    method: 'POST',
    contentType: 'application/json',
    returns: 'application/json',
    inputSpec: `{\n  "json": "[{\\"id\\": 1, \\"name\\": \\"Kuwy\\"}, {\\"id\\": 2, \\"name\\": \\"Mobile\\"}]"\n}`,
    successResponse: `{\n  "success": true,\n  "rowCount": 2,\n  "columnCount": 2,\n  "csv": "id,name\\n1,Kuwy\\n2,Mobile\\n"\n}`,
    failureResponse: `{\n  "status": 400,\n  "error": "Malformed JSON Request",\n  "message": "Request body contains invalid or malformed JSON syntax."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/converters/json-to-csv" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"json":"[{\\"id\\":1,\\"name\\":\\"Kuwy\\"},{\\"id\\":2,\\"name\\":\\"Mobile\\"}]"}'`,
  },
  {
    id: 'csv-to-json',
    category: 'data',
    name: 'CSV to JSON Converter',
    desc: 'Parses tabular CSV strings into structured JSON object arrays.',
    endpoint: '/api/v1/converters/csv-to-json',
    method: 'POST',
    contentType: 'application/json',
    returns: 'application/json',
    inputSpec: `{\n  "csv": "id,name,city\\n101,John,Chennai\\n102,David,Bengaluru"\n}`,
    successResponse: `{\n  "success": true,\n  "rowCount": 2,\n  "json": [\n    {"id": "101", "name": "John", "city": "Chennai"},\n    {"id": "102", "name": "David", "city": "Bengaluru"}\n  ]\n}`,
    failureResponse: `{\n  "error": "'csv' field is required."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/converters/csv-to-json" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"csv":"id,name\\n1,Kuwy\\n2,Mobile"}'`,
  },
  {
    id: 'base64-encode',
    category: 'data',
    name: 'Base64 Encoder',
    desc: 'Encodes raw UTF-8 text strings into standard RFC 4648 Base64 strings.',
    endpoint: '/api/v1/converters/base64-encode',
    method: 'POST',
    contentType: 'application/json',
    returns: 'application/json',
    inputSpec: `{\n  "text": "Hello Kuwy Mobile!"\n}`,
    successResponse: `{\n  "success": true,\n  "encoded": "SGVsbG8gS3V3eSBNb2JpbGUh"\n}`,
    failureResponse: `{\n  "error": "'text' field is required."\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/converters/base64-encode" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"text":"Hello Kuwy Mobile!"}'`,
  },
  {
    id: 'base64-decode',
    category: 'data',
    name: 'Base64 Decoder',
    desc: 'Decodes Base64 encoded strings back into clean UTF-8 text.',
    endpoint: '/api/v1/converters/base64-decode',
    method: 'POST',
    contentType: 'application/json',
    returns: 'application/json',
    inputSpec: `{\n  "encoded": "SGVsbG8gS3V3eSBNb2JpbGUh"\n}`,
    successResponse: `{\n  "success": true,\n  "decoded": "Hello Kuwy Mobile!"\n}`,
    failureResponse: `{\n  "error": "Invalid Base64 input string"\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/converters/base64-decode" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"encoded":"SGVsbG8gS3V3eSBNb2JpbGUh"}'`,
  },
  {
    id: 'hash-generator',
    category: 'data',
    name: 'Cryptographic Hash Generator',
    desc: 'Computes SHA-256, SHA-512, MD5, or SHA-1 hashes for payload integrity verification.',
    endpoint: '/api/v1/converters/hash',
    method: 'POST',
    contentType: 'application/json',
    returns: 'application/json',
    inputSpec: `{\n  "text": "verify-me",\n  "algorithm": "SHA-256"\n}`,
    successResponse: `{\n  "success": true,\n  "algorithm": "SHA-256",\n  "inputLength": 9,\n  "hash": "86c4d74090f98ad12e1278d56cbb1927182b8614066f6eefd8343a427bb9ec7e"\n}`,
    failureResponse: `{\n  "error": "Unsupported algorithm: SHA-999"\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/converters/hash" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"text":"verify-me","algorithm":"SHA-256"}'`,
  },
];
