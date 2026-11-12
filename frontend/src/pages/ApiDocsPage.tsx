import React, { useState, useEffect } from 'react';
import { api, getStoredToken } from '../services/api';

export const ApiDocsPage: React.FC = () => {
  // Active Primary Tab: Separating Converter Tools APIs from Document OCR & KYC APIs
  const [activeTab, setActiveTab] = useState<'converters' | 'ocr' | 'auth'>('converters');

  // Code snippet language selector (DEFAULT TO CURL as requested)
  const [mobileLang, setMobileLang] = useState<'curl' | 'swift' | 'kotlin' | 'flutter' | 'reactnative'>('curl');

  // Search filter for converters
  const [converterSearch, setConverterSearch] = useState('');

  // Selected sub-category for converters
  const [converterCategory, setConverterCategory] = useState<'all' | 'documents' | 'optimization' | 'pages' | 'security' | 'data'>('all');

  // Live Token Generator State
  const [authEmail, setAuthEmail] = useState('demo@kuwy.com');
  const [authPassword, setAuthPassword] = useState('Password@123');
  const [liveToken, setLiveToken] = useState<string>(getStoredToken() || '');
  const [tokenLoading, setTokenLoading] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);

  // Live Catalog Discovery Test
  const [catalogData, setCatalogData] = useState<any>(null);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);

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

  const fetchLiveCatalog = async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const res = await fetch('http://localhost:8085/api/v1/converters', {
        headers: {
          'X-API-KEY': 'kuwy_mobile_live_key_2026',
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
  const mobileApiKey = 'kuwy_mobile_live_key_2026';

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
    <div className="container-fluid px-lg-5 px-3 py-4" style={{ maxWidth: '1420px' }}>
      {/* Page Header */}
      <div className="mb-4">
        <div className="d-flex align-items-center gap-2 mb-2 flex-wrap">
          <span className="badge bg-danger text-white rounded-pill px-3 py-1 font-monospace" style={{ fontSize: '0.75rem' }}>
            Kuwy API v1.0 • REST & Stream
          </span>
          <span className="badge bg-dark text-white rounded-pill px-3 py-1 font-monospace" style={{ fontSize: '0.75rem' }}>
            Auth: X-API-KEY: {mobileApiKey}
          </span>
          <span className="badge bg-light text-muted border rounded-pill px-3 py-1 font-monospace" style={{ fontSize: '0.75rem' }}>
            Base URL: http://localhost:8085
          </span>
        </div>
        <h1 className="fw-bolder text-dark mb-2" style={{ letterSpacing: '-0.02em', fontSize: '2.4rem' }}>
          API Documentation & Integration Hub
        </h1>
        <p className="text-secondary" style={{ fontSize: '1.05rem', maxWidth: '920px', lineHeight: '1.6' }}>
          Production developer reference with step-by-step instructions, cURL commands by default, input/output schemas, and failure/error response examples for both <strong>Converter Tools</strong> and <strong>Document OCR APIs</strong>.
        </p>
      </div>

      {/* Primary Category Separation Tabs: Converter Tools vs OCR APIs vs Auth */}
      <div className="d-flex align-items-stretch align-items-sm-center gap-2 border-bottom mb-4 flex-column flex-sm-row pb-2">
        <button
          className={`btn btn-md rounded-pill px-3 px-sm-4 py-2 fw-bold d-flex align-items-center justify-content-center gap-2 ${
            activeTab === 'converters' ? 'btn-danger shadow-sm text-white' : 'btn-outline-secondary'
          }`}
          onClick={() => setActiveTab('converters')}
        >
          <i className="bi bi-arrow-repeat fs-6"></i>
          <span>1. Converter Tools APIs</span>
          <span className="badge bg-white text-danger rounded-pill px-2">25 Tools</span>
        </button>

        <button
          className={`btn btn-md rounded-pill px-3 px-sm-4 py-2 fw-bold d-flex align-items-center justify-content-center gap-2 ${
            activeTab === 'ocr' ? 'btn-danger shadow-sm text-white' : 'btn-outline-secondary'
          }`}
          onClick={() => setActiveTab('ocr')}
        >
          <i className="bi bi-file-earmark-person fs-6"></i>
          <span>2. Document OCR & KYC APIs</span>
          <span className="badge bg-white text-danger rounded-pill px-2">9 Docs</span>
        </button>

        <button
          className={`btn btn-md rounded-pill px-3 px-sm-4 py-2 fw-bold d-flex align-items-center justify-content-center gap-2 ${
            activeTab === 'auth' ? 'btn-danger shadow-sm text-white' : 'btn-outline-secondary'
          }`}
          onClick={() => setActiveTab('auth')}
        >
          <i className="bi bi-shield-lock-fill fs-6"></i>
          <span>3. Authentication & Tokens</span>
        </button>
      </div>

      {/* ======================================================================
          SECTION 1: CONVERTER TOOLS APIS (SEPARATE)
          ====================================================================== */}
      {activeTab === 'converters' && (
        <div>
          {/* Step-by-Step Guide for Converter Tools */}
          <div className="card border-0 shadow-sm mb-4 p-4" style={{ borderRadius: '16px', background: 'linear-gradient(135deg, #1e1b4b 0%, #0f172a 100%)', color: '#ffffff' }}>
            <div className="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-3">
              <div>
                <span className="badge bg-primary text-white rounded-pill px-3 py-1 mb-2 font-monospace text-uppercase" style={{ fontSize: '0.72rem' }}>
                  Step-by-Step Integration Guide
                </span>
                <h3 className="fw-bold text-white mb-1">How to Use Converter Tools APIs</h3>
                <p className="text-slate-300 small mb-0" style={{ maxWidth: '850px' }}>
                  All document converter endpoints stream the processed binary file (PDF, JPG, ZIP) back immediately. Data converters accept and return structured JSON.
                </p>
              </div>

              <div className="bg-black bg-opacity-40 p-3 rounded-3 border border-secondary border-opacity-25 text-end">
                <span className="small text-slate-400 d-block mb-1" style={{ fontSize: '0.75rem' }}>Authentication Header:</span>
                <code className="text-success fw-bold font-monospace d-block" style={{ fontSize: '0.85rem' }}>
                  X-API-KEY: {mobileApiKey}
                </code>
                <span className="text-slate-400 small" style={{ fontSize: '0.72rem' }}>or Bearer JWT Token</span>
              </div>
            </div>

            {/* 4 Steps Flow */}
            <div className="row g-3 mb-4">
              <div className="col-md-3">
                <div className="p-3 rounded-3 bg-black bg-opacity-30 border border-secondary border-opacity-25 h-100">
                  <div className="fw-bold text-warning small mb-1">Step 1: Set Auth Header</div>
                  <p className="text-slate-300 small mb-0" style={{ fontSize: '0.78rem' }}>
                    Pass header <code>X-API-KEY: {mobileApiKey}</code> on every HTTP request.
                  </p>
                </div>
              </div>
              <div className="col-md-3">
                <div className="p-3 rounded-3 bg-black bg-opacity-30 border border-secondary border-opacity-25 h-100">
                  <div className="fw-bold text-info small mb-1">Step 2: Format Request</div>
                  <p className="text-slate-300 small mb-0" style={{ fontSize: '0.78rem' }}>
                    Use <code>multipart/form-data</code> for file converters or <code>application/json</code> for developer utilities.
                  </p>
                </div>
              </div>
              <div className="col-md-3">
                <div className="p-3 rounded-3 bg-black bg-opacity-30 border border-secondary border-opacity-25 h-100">
                  <div className="fw-bold text-success small mb-1">Step 3: Receive Output</div>
                  <p className="text-slate-300 small mb-0" style={{ fontSize: '0.78rem' }}>
                    Download the stream directly using filename from <code>Content-Disposition</code> or parse returned JSON.
                  </p>
                </div>
              </div>
              <div className="col-md-3">
                <div className="p-3 rounded-3 bg-black bg-opacity-30 border border-secondary border-opacity-25 h-100">
                  <div className="fw-bold text-danger small mb-1">Step 4: Handle Errors</div>
                  <p className="text-slate-300 small mb-0" style={{ fontSize: '0.78rem' }}>
                    Catch HTTP 400 (Bad Request), 401 (Unauthorized), or 415. Parse the standardized JSON error envelope.
                  </p>
                </div>
              </div>
            </div>

            {/* Code Snippet Box with DEFAULT TO CURL */}
            <div className="bg-black bg-opacity-50 p-3 rounded-3 border border-secondary border-opacity-30">
              <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
                <div className="d-flex gap-2 align-items-center flex-wrap">
                  <span className="text-slate-400 small me-1 fw-bold" style={{ fontSize: '0.75rem' }}>Select Language:</span>
                  <button
                    className={`btn btn-xs px-3 py-1 rounded-pill fw-bold ${mobileLang === 'curl' ? 'btn-danger shadow-sm' : 'btn-outline-light'}`}
                    style={{ fontSize: '0.75rem' }}
                    onClick={() => setMobileLang('curl')}
                  >
                    <i className="bi bi-terminal me-1"></i> cURL (Default)
                  </button>
                  <button
                    className={`btn btn-xs px-3 py-1 rounded-pill fw-bold ${mobileLang === 'swift' ? 'btn-danger shadow-sm' : 'btn-outline-light'}`}
                    style={{ fontSize: '0.75rem' }}
                    onClick={() => setMobileLang('swift')}
                  >
                    <i className="bi bi-apple me-1"></i> Swift (iOS)
                  </button>
                  <button
                    className={`btn btn-xs px-3 py-1 rounded-pill fw-bold ${mobileLang === 'kotlin' ? 'btn-danger shadow-sm' : 'btn-outline-light'}`}
                    style={{ fontSize: '0.75rem' }}
                    onClick={() => setMobileLang('kotlin')}
                  >
                    <i className="bi bi-android2 me-1"></i> Kotlin (Android)
                  </button>
                  <button
                    className={`btn btn-xs px-3 py-1 rounded-pill fw-bold ${mobileLang === 'flutter' ? 'btn-danger shadow-sm' : 'btn-outline-light'}`}
                    style={{ fontSize: '0.75rem' }}
                    onClick={() => setMobileLang('flutter')}
                  >
                    <i className="bi bi-layers me-1"></i> Flutter / Dart
                  </button>
                  <button
                    className={`btn btn-xs px-3 py-1 rounded-pill fw-bold ${mobileLang === 'reactnative' ? 'btn-danger shadow-sm' : 'btn-outline-light'}`}
                    style={{ fontSize: '0.75rem' }}
                    onClick={() => setMobileLang('reactnative')}
                  >
                    <i className="bi bi-code-square me-1"></i> React Native
                  </button>
                </div>

                <button
                  className="btn btn-xs btn-outline-light py-1 px-2 fw-semibold"
                  style={{ fontSize: '0.72rem' }}
                  onClick={() => {
                    const code = getMobileCodeSnippet(mobileLang);
                    handleCopy(`mobileSnippet_${mobileLang}`, code);
                  }}
                >
                  <i className={`bi ${copiedId === `mobileSnippet_${mobileLang}` ? 'bi-check-lg text-success' : 'bi-clipboard'} me-1`}></i>
                  {copiedId === `mobileSnippet_${mobileLang}` ? 'Copied Snippet!' : 'Copy Snippet'}
                </button>
              </div>

              {/* Code Snippet Display */}
              <pre className="p-3 bg-black rounded-3 font-monospace small mb-0 text-white" style={{ fontSize: '0.76rem', maxHeight: '280px', overflowY: 'auto' }}>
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
  "message": "Full authentication is required. Please provide X-API-KEY header or Bearer JWT token.",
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
                  onClick={() => handleCopy('catalogCurl', `curl -X GET "http://localhost:8085/api/v1/converters" -H "X-API-KEY: ${mobileApiKey}"`)}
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
  -H "X-API-KEY: ${mobileApiKey}"`}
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
                      Auth: <code>X-API-KEY: {mobileApiKey}</code>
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
          SECTION 2: DOCUMENT OCR & KYC APIS (COMPLETELY SEPARATE)
          ====================================================================== */}
      {activeTab === 'ocr' && (
        <div>
          {/* OCR Overview & Step-by-Step Instructions */}
          <div className="card border-0 shadow-sm mb-4 p-4" style={{ borderRadius: '16px', background: 'linear-gradient(135deg, #064e3b 0%, #0f172a 100%)', color: '#ffffff' }}>
            <span className="badge bg-success text-white rounded-pill px-3 py-1 mb-2 font-monospace text-uppercase" style={{ fontSize: '0.72rem' }}>
              High-Precision Intelligent Extraction
            </span>
            <h3 className="fw-bold text-white mb-1">Document OCR & Identity KYC Extraction API</h3>
            <p className="text-slate-300 small mb-3" style={{ maxWidth: '850px' }}>
              Extract structured identity metadata from single or multi-page Indian identity and business documents including <strong>Aadhaar Card</strong>, <strong>PAN Card</strong>, <strong>Driving Licence</strong>, <strong>Voter ID</strong>, <strong>Passport</strong>, <strong>RC Copy</strong>, <strong>Invoice / Bill</strong>, and <strong>Delivery Order (DO Copy)</strong>.
            </p>

            <div className="row g-3">
              <div className="col-md-3">
                <div className="p-3 rounded-3 bg-black bg-opacity-30 border border-success border-opacity-25 h-100">
                  <div className="fw-bold text-warning small mb-1">Step 1: Choose Doc Type</div>
                  <p className="text-slate-300 small mb-0" style={{ fontSize: '0.78rem' }}>
                    Specify <code>documentType</code>: AADHAR_CARD, PAN_CARD, LICENCE_COPY, VOTER_ID, PASSPORT, RC_COPY, INVOICE_BILL, DO_COPY.
                  </p>
                </div>
              </div>
              <div className="col-md-3">
                <div className="p-3 rounded-3 bg-black bg-opacity-30 border border-success border-opacity-25 h-100">
                  <div className="fw-bold text-info small mb-1">Step 2: Choose Language</div>
                  <p className="text-slate-300 small mb-0" style={{ fontSize: '0.78rem' }}>
                    Set <code>language</code>: <code>eng</code> (English), <code>tam</code> (Tamil), or <code>hin</code> (Hindi).
                  </p>
                </div>
              </div>
              <div className="col-md-3">
                <div className="p-3 rounded-3 bg-black bg-opacity-30 border border-success border-opacity-25 h-100">
                  <div className="fw-bold text-success small mb-1">Step 3: Upload File</div>
                  <p className="text-slate-300 small mb-0" style={{ fontSize: '0.78rem' }}>
                    Send binary file (JPEG, PNG, PDF) using multipart form field <code>file</code>.
                  </p>
                </div>
              </div>
              <div className="col-md-3">
                <div className="p-3 rounded-3 bg-black bg-opacity-30 border border-success border-opacity-25 h-100">
                  <div className="fw-bold text-danger small mb-1">Step 4: Receive KYC JSON</div>
                  <p className="text-slate-300 small mb-0" style={{ fontSize: '0.78rem' }}>
                    Instant JSON response with normalized key-value fields and confidence metrics.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Primary OCR Endpoint: POST /api/documents */}
          <div className="card border-0 shadow-sm p-4 mb-4" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
              <div className="d-flex align-items-center gap-2">
                <span className="badge bg-success px-2 py-1 font-monospace fw-bold">POST</span>
                <span className="fw-bold font-monospace text-dark fs-5">/api/documents</span>
                <span className="text-muted small ms-2">— Upload & Extract Identity Document</span>
              </div>
              <span className="badge bg-dark text-white font-monospace small">X-API-KEY or Bearer Token</span>
            </div>

            <div className="row g-3 mb-3">
              {/* Input Specification */}
              <div className="col-lg-6">
                <span className="small fw-bold text-muted text-uppercase d-block mb-1" style={{ fontSize: '0.72rem' }}>
                  Input Multipart Form Fields
                </span>
                <pre className="p-3 bg-light rounded-3 border font-monospace small mb-0" style={{ fontSize: '0.75rem' }}>
{`Content-Type: multipart/form-data

Headers:
  X-API-KEY: kuwy_mobile_live_key_2026

Form Fields:
  file: [Binary File: JPEG, PNG, PDF up to 50MB]
  documentType: "AADHAR_CARD" | "PAN_CARD" | "LICENCE_COPY" | "VOTER_ID" | "PASSPORT" | "RC_COPY" | "INVOICE_BILL" | "DO_COPY" | "OTHERS"
  language: "eng" | "tam" | "hin"`}
                </pre>
              </div>

              {/* Output Specification */}
              <div className="col-lg-6">
                <span className="small fw-bold text-success text-uppercase d-block mb-1" style={{ fontSize: '0.72rem' }}>
                  Success Output JSON (200 OK)
                </span>
                <pre className="p-3 bg-light rounded-3 border font-monospace small mb-0" style={{ fontSize: '0.75rem' }}>
{`{
  "id": 1042,
  "fileName": "sample_aadhaar.jpg",
  "documentType": "AADHAR_CARD",
  "status": "COMPLETED",
  "extractedFields": {
    "id": "9876 5432 1098",
    "name": "Karthik Subramanian",
    "dob": "14/08/1988",
    "gender": "Male",
    "address": "42 Anna Nagar, Chennai, Tamil Nadu 600040"
  },
  "rawText": "GOVERNMENT OF INDIA ... 9876 5432 1098 ...",
  "confidence": 0.96,
  "processingTimeMs": 842
}`}
                </pre>
              </div>
            </div>

            {/* Failure Output Specification */}
            <div className="mb-3">
              <span className="small fw-bold text-danger text-uppercase d-block mb-1" style={{ fontSize: '0.72rem' }}>
                Failure Example: 400 Bad Request (Missing File or Unreadable Image)
              </span>
              <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.75rem' }}>
{`HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "status": 400,
  "error": "Bad Request",
  "message": "File part 'file' is required and cannot be empty.",
  "path": "/api/documents",
  "timestamp": "2026-11-12T18:48:30"
}`}
              </pre>
            </div>

            {/* Ready to Run cURL */}
            <div>
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>Ready-to-Run cURL Command (Default)</span>
                <button
                  className="btn btn-sm btn-outline-danger fw-bold"
                  onClick={() => handleCopy('ocrCurl', `curl -X POST "http://localhost:8085/api/documents" \\
  -H "X-API-KEY: ${mobileApiKey}" \\
  -F "file=@/path/to/aadhaar_card.jpg" \\
  -F "documentType=AADHAR_CARD" \\
  -F "language=eng"`)}
                >
                  <i className={`bi ${copiedId === 'ocrCurl' ? 'bi-check-lg text-success' : 'bi-clipboard'} me-1`}></i>
                  {copiedId === 'ocrCurl' ? 'Copied cURL!' : 'Copy cURL'}
                </button>
              </div>
              <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.78rem' }}>
{`curl -X POST "http://localhost:8085/api/documents" \\
  -H "X-API-KEY: ${mobileApiKey}" \\
  -F "file=@/path/to/aadhaar_card.jpg" \\
  -F "documentType=AADHAR_CARD" \\
  -F "language=eng"`}
              </pre>
            </div>
          </div>

          {/* Secondary Direct OCR Endpoints */}
          <div className="row g-4">
            {/* Image to Text OCR */}
            <div className="col-lg-6">
              <div className="card h-100 border-0 shadow-sm p-4" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                <div className="d-flex align-items-center gap-2 mb-2">
                  <span className="badge bg-danger px-2 py-1 font-monospace fw-bold">POST</span>
                  <span className="fw-bold font-monospace text-dark">/api/v1/convert/direct/image-to-text</span>
                </div>
                <h5 className="fw-bold text-dark mb-1">Direct Image-to-Text OCR</h5>
                <p className="text-secondary small mb-3">Extracts text from phone photos, receipts, or raw images without database storage.</p>

                <div className="mb-2">
                  <span className="small fw-bold text-muted text-uppercase d-block" style={{ fontSize: '0.68rem' }}>Success Output (200 OK)</span>
                  <pre className="p-2 bg-light rounded border font-monospace small mb-0" style={{ fontSize: '0.72rem' }}>
{`Content-Type: text/plain

INVOICE #4092
Total Amount: Rs. 14,500.00
Date: 12-Nov-2026`}
                  </pre>
                </div>

                <div className="mb-2">
                  <span className="small fw-bold text-danger text-uppercase d-block" style={{ fontSize: '0.68rem' }}>Failure Output (400 Bad Request)</span>
                  <pre className="p-2 bg-light rounded border font-monospace small mb-0" style={{ fontSize: '0.72rem' }}>
{`{"status": 400, "error": "Bad Request", "message": "At least one image is required for OCR."}`}
                  </pre>
                </div>

                <div className="mt-2">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.68rem' }}>cURL Command</span>
                    <button
                      className="btn btn-xs btn-outline-danger py-1 px-2 fw-semibold"
                      style={{ fontSize: '0.7rem' }}
                      onClick={() => handleCopy('imgTxtCurl', `curl -X POST "http://localhost:8085/api/v1/convert/direct/image-to-text?language=eng" -H "X-API-KEY: ${mobileApiKey}" -F "files=@receipt.jpg"`)}
                    >
                      <i className="bi bi-clipboard me-1"></i> Copy
                    </button>
                  </div>
                  <pre className="p-2 bg-dark text-white rounded font-monospace small mb-0" style={{ fontSize: '0.74rem' }}>
{`curl -X POST "http://localhost:8085/api/v1/convert/direct/image-to-text?language=eng" \\
  -H "X-API-KEY: ${mobileApiKey}" \\
  -F "files=@receipt.jpg"`}
                  </pre>
                </div>
              </div>
            </div>

            {/* Scanned PDF OCR */}
            <div className="col-lg-6">
              <div className="card h-100 border-0 shadow-sm p-4" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                <div className="d-flex align-items-center gap-2 mb-2">
                  <span className="badge bg-danger px-2 py-1 font-monospace fw-bold">POST</span>
                  <span className="fw-bold font-monospace text-dark">/api/v1/convert/direct/ocr</span>
                </div>
                <h5 className="fw-bold text-dark mb-1">Direct Scanned PDF OCR</h5>
                <p className="text-secondary small mb-3">Runs OCR page-by-page on scanned raster PDF files and extracts all readable text.</p>

                <div className="mb-2">
                  <span className="small fw-bold text-muted text-uppercase d-block" style={{ fontSize: '0.68rem' }}>Success Output (200 OK)</span>
                  <pre className="p-2 bg-light rounded border font-monospace small mb-0" style={{ fontSize: '0.72rem' }}>
{`Content-Type: text/plain

Page 1 Text Content...
Page 2 Text Content...`}
                  </pre>
                </div>

                <div className="mb-2">
                  <span className="small fw-bold text-danger text-uppercase d-block" style={{ fontSize: '0.68rem' }}>Failure Output (400 Bad Request)</span>
                  <pre className="p-2 bg-light rounded border font-monospace small mb-0" style={{ fontSize: '0.72rem' }}>
{`{"status": 400, "error": "Bad Request", "message": "PDF file is required and cannot be empty."}`}
                  </pre>
                </div>

                <div className="mt-2">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.68rem' }}>cURL Command</span>
                    <button
                      className="btn btn-xs btn-outline-danger py-1 px-2 fw-semibold"
                      style={{ fontSize: '0.7rem' }}
                      onClick={() => handleCopy('scannedPdfOcrCurl', `curl -X POST "http://localhost:8085/api/v1/convert/direct/ocr?language=eng" -H "X-API-KEY: ${mobileApiKey}" -F "file=@scanned.pdf"`)}
                    >
                      <i className="bi bi-clipboard me-1"></i> Copy
                    </button>
                  </div>
                  <pre className="p-2 bg-dark text-white rounded font-monospace small mb-0" style={{ fontSize: '0.74rem' }}>
{`curl -X POST "http://localhost:8085/api/v1/convert/direct/ocr?language=eng" \\
  -H "X-API-KEY: ${mobileApiKey}" \\
  -F "file=@scanned.pdf"`}
                  </pre>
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
          <div className="card border-0 shadow-sm mb-4 p-4" style={{ borderRadius: '16px', background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', color: '#ffffff' }}>
            <div className="row align-items-center g-4">
              <div className="col-lg-6">
                <div className="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill mb-2" style={{ background: 'rgba(239, 68, 68, 0.2)', border: '1px solid rgba(248, 113, 113, 0.3)' }}>
                  <i className="bi bi-key-fill text-danger"></i>
                  <span className="small fw-bold text-danger text-uppercase" style={{ fontSize: '0.74rem' }}>
                    Dual Authentication Supported
                  </span>
                </div>
                <h3 className="fw-bold text-white mb-2">Authentication Architecture</h3>
                <p className="text-slate-300 small mb-3">
                  Mobile applications and automated clients can authenticate using the static API Key in <code className="text-info bg-dark px-2 py-1 rounded">X-API-KEY: {mobileApiKey}</code>, or by generating a JWT bearer token via user credentials.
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
                      Active Bearer Token
                    </span>
                    <button
                      className="btn btn-xs btn-outline-light py-1 px-2 fw-semibold"
                      style={{ fontSize: '0.72rem' }}
                      onClick={() => handleCopy('activeToken', activeToken)}
                    >
                      <i className={`bi ${copiedId === 'activeToken' ? 'bi-check-lg text-success' : 'bi-clipboard'} me-1`}></i>
                      <span className="ms-1">{copiedId === 'activeToken' ? 'Copied!' : 'Copy Token'}</span>
                    </button>
                  </div>

                  <div
                    className="font-monospace text-info small p-2 rounded bg-black"
                    style={{ fontSize: '0.72rem', wordBreak: 'break-all', maxHeight: '110px', overflowY: 'auto' }}
                  >
                    {activeToken}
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
{`{"token":"eyJ0e...","user":{"email":"demo@kuwy.com"}}`}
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
  -d '{"email":"demo@kuwy.com","password":"Password@123"}'`)}
                  >
                    <i className="bi bi-clipboard me-1"></i> Copy
                  </button>
                </div>
                <pre className="p-2 bg-dark text-white rounded font-monospace small mb-0" style={{ fontSize: '0.74rem' }}>
{`curl -X POST "http://localhost:8085/api/v1/auth/login" \\
  -H "Content-Type: application/json" \\
  -d '{"email":"demo@kuwy.com","password":"Password@123"}'`}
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
{`{"id":1,"name":"Kuwy User","email":"demo@kuwy.com"}`}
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
# KUWY DIRECT CONVERTER API - cURL CHEAT SHEET (DEFAULT OPTION)
# ================================================================

# 1. Convert Word (.docx) to PDF
curl -X POST "http://localhost:8085/api/v1/convert/direct/word-to-pdf" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@sample.docx" \\
  -o converted.pdf

# 2. Combine multiple images into a single PDF
curl -X POST "http://localhost:8085/api/v1/convert/direct/image-to-pdf" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "files=@photo1.jpg" \\
  -F "files=@photo2.png" \\
  -o combined.pdf

# 3. Compress PDF file size
curl -X POST "http://localhost:8085/api/v1/convert/direct/compress-pdf?targetSizeKb=500" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@large.pdf" \\
  -o compressed.pdf

# 4. Merge multiple PDFs into one
curl -X POST "http://localhost:8085/api/v1/convert/direct/merge" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "files=@part1.pdf" \\
  -F "files=@part2.pdf" \\
  -o merged.pdf

# 5. Extract text via OCR
curl -X POST "http://localhost:8085/api/v1/convert/direct/image-to-text?language=eng" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "files=@receipt.jpg"`;

    case 'swift':
      return `// Swift 5.5+ (iOS 15+) using async/await & URLSession
import Foundation

class KuwyConverterClient {
    static let shared = KuwyConverterClient()
    private let baseURL = "http://localhost:8085"
    private let apiKey = "kuwy_mobile_live_key_2026"

    func convertWordToPDF(fileURL: URL) async throws -> URL {
        let endpoint = URL(string: "\\(baseURL)/api/v1/convert/direct/word-to-pdf")!
        var request = URLRequest(url: endpoint)
        request.httpMethod = "POST"
        request.setValue(apiKey, forHTTPHeaderField: "X-API-KEY")
        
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

class KuwyConverterApi(private val client: OkHttpClient = OkHttpClient()) {
    private val baseUrl = "http://10.0.2.2:8085" // 10.0.2.2 for Android Emulator, or your server IP
    private val apiKey = "kuwy_mobile_live_key_2026"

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
            .url("$baseUrl/api/v1/convert/direct/word-to-pdf")
            .addHeader("X-API-KEY", apiKey)
            .post(requestBody)
            .build()

        client.newCall(request).enqueue(object : Callback {
            override fun onFailure(call: Call, e: IOException) {
                callback(Result.failure(e))
            }

            override fun onResponse(call: Call, response: Response) {
                if (!response.isSuccessful) {
                    callback(Result.failure(IOException("Server error: \${response.code}")))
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

class KuwyConverterService {
  final Dio _dio = Dio(BaseOptions(
    baseUrl: 'http://10.0.2.2:8085',
    headers: {
      'X-API-KEY': 'kuwy_mobile_live_key_2026',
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
    final savePath = '\${tempDir.path}/converted_\${DateTime.now().millisecondsSinceEpoch}.pdf';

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
const API_KEY = 'kuwy_mobile_live_key_2026';

export async function convertWordToPdf(localFileUri, outputFilename = 'converted.pdf') {
  const uploadUrl = \`\${BASE_URL}/api/v1/convert/direct/word-to-pdf\`;
  const downloadTarget = \`\${FileSystem.documentDirectory}\${outputFilename}\`;

  const response = await FileSystem.uploadAsync(uploadUrl, localFileUri, {
    fieldName: 'file',
    httpMethod: 'POST',
    uploadType: FileSystem.FileSystemUploadType.MULTIPART,
    headers: {
      'X-API-KEY': API_KEY,
    },
  });

  if (response.status === 200) {
    return downloadTarget;
  } else {
    throw new Error(\`Conversion failed with status: \${response.status}\`);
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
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
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -H "Content-Type: application/json" \\
  -d '{"text":"verify-me","algorithm":"SHA-256"}'`,
  },
];
