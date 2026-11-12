import React, { useState, useEffect } from 'react';
import { api, getStoredToken } from '../services/api';

export const ApiDocsPage: React.FC = () => {
  // Active Doc Tab
  const [activeTab, setActiveTab] = useState<'mobile' | 'devconverters' | 'ocr' | 'pdfjobs' | 'auth'>('mobile');

  // Mobile code snippet language selector
  const [mobileLang, setMobileLang] = useState<'swift' | 'kotlin' | 'flutter' | 'reactnative' | 'curl'>('swift');

  // Search filter for converters
  const [converterSearch, setConverterSearch] = useState('');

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
  const filteredConverters = DIRECT_CONVERTERS.filter((tool) =>
    tool.name.toLowerCase().includes(converterSearch.toLowerCase()) ||
    tool.endpoint.toLowerCase().includes(converterSearch.toLowerCase()) ||
    tool.desc.toLowerCase().includes(converterSearch.toLowerCase())
  );

  return (
    <div className="container-fluid px-lg-5 px-3 py-4" style={{ maxWidth: '1380px' }}>
      {/* Page Title & Breadcrumb */}
      <div className="mb-4">
        <div className="d-flex align-items-center gap-2 mb-2 flex-wrap">
          <span className="badge bg-danger text-white rounded-pill px-3 py-1 font-monospace" style={{ fontSize: '0.75rem' }}>
            REST API v1.0 • Mobile & Cloud Ready
          </span>
          <span className="badge bg-dark text-white rounded-pill px-3 py-1 font-monospace" style={{ fontSize: '0.75rem' }}>
            API Key Auth: X-API-KEY: {mobileApiKey}
          </span>
          <span className="badge bg-light text-muted border rounded-pill px-3 py-1 font-monospace" style={{ fontSize: '0.75rem' }}>
            Base URL: http://localhost:8085
          </span>
        </div>
        <h1 className="fw-bolder text-dark mb-2" style={{ letterSpacing: '-0.02em', fontSize: '2.4rem' }}>
          API Documentation & cURL Reference Hub
        </h1>
        <p className="text-secondary" style={{ fontSize: '1.05rem', maxWidth: '880px', lineHeight: '1.6' }}>
          Complete developer reference with copy-paste ready <strong>cURL commands</strong> displayed for every API endpoint. Includes direct streaming document converters for mobile teams, OCR KYC extraction, and developer utilities.
        </p>
      </div>

      {/* Navigation Tabs */}
      <div className="d-flex gap-2 border-bottom mb-4 flex-wrap pb-2">
        <button
          className={`btn btn-sm rounded-pill px-3 py-2 fw-bold d-flex align-items-center gap-2 ${
            activeTab === 'mobile' ? 'btn-danger shadow-sm text-white' : 'btn-outline-secondary'
          }`}
          onClick={() => setActiveTab('mobile')}
        >
          <i className="bi bi-phone-fill"></i>
          <span>Mobile Converter APIs (Direct Stream)</span>
          <span className="badge bg-white text-danger rounded-pill px-2">20 Tools</span>
        </button>

        <button
          className={`btn btn-sm rounded-pill px-3 py-2 fw-bold d-flex align-items-center gap-2 ${
            activeTab === 'devconverters' ? 'btn-danger shadow-sm text-white' : 'btn-outline-secondary'
          }`}
          onClick={() => setActiveTab('devconverters')}
        >
          <i className="bi bi-code-slash"></i>
          <span>Data Converters (JSON, CSV, Base64, Hash)</span>
          <span className="badge bg-white text-danger rounded-pill px-2">5 Tools</span>
        </button>

        <button
          className={`btn btn-sm rounded-pill px-3 py-2 fw-bold d-flex align-items-center gap-2 ${
            activeTab === 'ocr' ? 'btn-danger shadow-sm text-white' : 'btn-outline-secondary'
          }`}
          onClick={() => setActiveTab('ocr')}
        >
          <i className="bi bi-file-earmark-person"></i>
          <span>Document OCR & KYC Extraction</span>
        </button>

        <button
          className={`btn btn-sm rounded-pill px-3 py-2 fw-bold d-flex align-items-center gap-2 ${
            activeTab === 'pdfjobs' ? 'btn-danger shadow-sm text-white' : 'btn-outline-secondary'
          }`}
          onClick={() => setActiveTab('pdfjobs')}
        >
          <i className="bi bi-stack"></i>
          <span>Batch PDF Jobs (Async)</span>
        </button>

        <button
          className={`btn btn-sm rounded-pill px-3 py-2 fw-bold d-flex align-items-center gap-2 ${
            activeTab === 'auth' ? 'btn-danger shadow-sm text-white' : 'btn-outline-secondary'
          }`}
          onClick={() => setActiveTab('auth')}
        >
          <i className="bi bi-key-fill"></i>
          <span>Auth & Tokens</span>
        </button>
      </div>

      {/* ======================================================================
          TAB 1: MOBILE CONVERTER APIS (DIRECT STREAMING WITH VISIBLE CURLS)
          ====================================================================== */}
      {activeTab === 'mobile' && (
        <div>
          {/* Quick Start Card for Mobile Developers */}
          <div className="card border-0 shadow-sm mb-4 p-4" style={{ borderRadius: '16px', background: 'linear-gradient(135deg, #1e1b4b 0%, #0f172a 100%)', color: '#ffffff' }}>
            <div className="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-3">
              <div>
                <span className="badge bg-primary text-white rounded-pill px-3 py-1 mb-2 font-monospace text-uppercase" style={{ fontSize: '0.72rem' }}>
                  Mobile Engineering Ready
                </span>
                <h3 className="fw-bold text-white mb-1">Direct File Streaming Architecture</h3>
                <p className="text-slate-300 small mb-0" style={{ maxWidth: '800px' }}>
                  No polling or async job lookups required. Send a single <code className="text-warning">multipart/form-data</code> HTTP POST and receive the converted file (PDF, JPG, or ZIP) directly in the HTTP response stream with <code className="text-info">Content-Disposition: attachment</code>.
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

            {/* Mobile Language Selector Tabs */}
            <div className="bg-black bg-opacity-50 p-3 rounded-3 border border-secondary border-opacity-30">
              <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
                <div className="d-flex gap-2">
                  <button
                    className={`btn btn-xs px-3 py-1 rounded-pill fw-bold ${mobileLang === 'swift' ? 'btn-danger' : 'btn-outline-light'}`}
                    style={{ fontSize: '0.75rem' }}
                    onClick={() => setMobileLang('swift')}
                  >
                    <i className="bi bi-apple me-1"></i> Swift (iOS)
                  </button>
                  <button
                    className={`btn btn-xs px-3 py-1 rounded-pill fw-bold ${mobileLang === 'kotlin' ? 'btn-danger' : 'btn-outline-light'}`}
                    style={{ fontSize: '0.75rem' }}
                    onClick={() => setMobileLang('kotlin')}
                  >
                    <i className="bi bi-android2 me-1"></i> Kotlin (Android)
                  </button>
                  <button
                    className={`btn btn-xs px-3 py-1 rounded-pill fw-bold ${mobileLang === 'flutter' ? 'btn-danger' : 'btn-outline-light'}`}
                    style={{ fontSize: '0.75rem' }}
                    onClick={() => setMobileLang('flutter')}
                  >
                    <i className="bi bi-layers me-1"></i> Flutter / Dart
                  </button>
                  <button
                    className={`btn btn-xs px-3 py-1 rounded-pill fw-bold ${mobileLang === 'reactnative' ? 'btn-danger' : 'btn-outline-light'}`}
                    style={{ fontSize: '0.75rem' }}
                    onClick={() => setMobileLang('reactnative')}
                  >
                    <i className="bi bi-code-square me-1"></i> React Native
                  </button>
                  <button
                    className={`btn btn-xs px-3 py-1 rounded-pill fw-bold ${mobileLang === 'curl' ? 'btn-danger' : 'btn-outline-light'}`}
                    style={{ fontSize: '0.75rem' }}
                    onClick={() => setMobileLang('curl')}
                  >
                    <i className="bi bi-terminal me-1"></i> cURL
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

          {/* Section Header with Live Search Filter */}
          <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
            <div>
              <h3 className="fw-bold text-dark mb-0 d-flex align-items-center gap-2">
                <i className="bi bi-terminal-fill text-danger"></i>
                <span>Direct Converter APIs & Complete cURL Commands</span>
              </h3>
              <p className="text-secondary small mb-0">Every converter shows its ready-to-execute cURL command with parameters, input fields, and output types.</p>
            </div>

            <div style={{ maxWidth: '300px', width: '100%' }}>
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

          {/* Complete 20 Direct Converter Endpoints Directory with VISIBLE cURLs */}
          <div className="row g-3">
            {filteredConverters.map((tool) => (
              <div key={tool.id} className="col-lg-6">
                <div className="card h-100 border-0 shadow-sm p-3" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                  {/* Card Header */}
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <div className="d-flex align-items-center gap-2">
                      <span className="badge bg-danger px-2 py-1 font-monospace fw-bold" style={{ fontSize: '0.7rem' }}>POST</span>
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
                      <strong>Field:</strong> <code>{tool.field}</code> ({tool.accepts})
                      {tool.params && <span className="ms-2">| <strong>Params:</strong> {tool.params}</span>}
                    </div>
                  </div>

                  {/* VISIBLE cURL CODE BLOCK */}
                  <div className="mt-2">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.68rem', letterSpacing: '0.04em' }}>
                        Ready-to-Run cURL Command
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
          TAB 2: DEVELOPER DATA CONVERTERS (WITH VISIBLE CURLS)
          ====================================================================== */}
      {activeTab === 'devconverters' && (
        <div>
          <div className="card border-0 shadow-sm mb-4 p-4" style={{ borderRadius: '16px', background: '#0f172a', color: '#ffffff' }}>
            <span className="badge bg-info text-dark rounded-pill px-3 py-1 mb-2 font-monospace text-uppercase" style={{ fontSize: '0.72rem' }}>
              JSON Payload APIs
            </span>
            <h3 className="fw-bold text-white mb-1">Developer Data & Encoding Utilities</h3>
            <p className="text-slate-300 small mb-0" style={{ maxWidth: '800px' }}>
              Synchronous JSON-in / JSON-out utilities for converting datasets, calculating cryptographic checksums, and encoding/decoding Base64 payloads directly within mobile apps.
            </p>
          </div>

          <div className="row g-4">
            {DEV_CONVERTERS.map((dc) => (
              <div key={dc.id} className="col-lg-6">
                <div className="card h-100 border-0 shadow-sm p-4" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <div className="d-flex align-items-center gap-2">
                      <span className="badge bg-success px-2 py-1 font-monospace fw-bold">POST</span>
                      <span className="fw-bold font-monospace text-dark">{dc.endpoint}</span>
                    </div>
                  </div>
                  <h5 className="fw-bold text-dark mb-1">{dc.name}</h5>
                  <p className="text-secondary small mb-3">{dc.desc}</p>

                  <div className="row g-2 mb-3">
                    <div className="col-12">
                      <span className="small fw-bold text-muted text-uppercase d-block mb-1" style={{ fontSize: '0.7rem' }}>Sample Request Body</span>
                      <pre className="p-2 bg-light rounded border font-monospace small mb-0" style={{ fontSize: '0.74rem' }}>
                        {dc.sampleReq}
                      </pre>
                    </div>
                    <div className="col-12">
                      <span className="small fw-bold text-muted text-uppercase d-block mb-1" style={{ fontSize: '0.7rem' }}>Sample Response Body</span>
                      <pre className="p-2 bg-light rounded border font-monospace small mb-0" style={{ fontSize: '0.74rem' }}>
                        {dc.sampleRes}
                      </pre>
                    </div>
                  </div>

                  {/* VISIBLE cURL CODE BLOCK */}
                  <div className="mt-2">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.68rem', letterSpacing: '0.04em' }}>
                        cURL Command
                      </span>
                      <button
                        className="btn btn-xs btn-outline-danger py-1 px-2 fw-semibold"
                        style={{ fontSize: '0.7rem' }}
                        onClick={() => handleCopy(dc.id, dc.curl)}
                      >
                        <i className={`bi ${copiedId === dc.id ? 'bi-check-lg text-success' : 'bi-clipboard'} me-1`}></i>
                        {copiedId === dc.id ? 'Copied cURL!' : 'Copy cURL'}
                      </button>
                    </div>
                    <pre className="p-2 bg-dark text-white rounded font-monospace small mb-0" style={{ fontSize: '0.74rem', overflowX: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                      {dc.curl}
                    </pre>
                  </div>

                  <div className="d-flex justify-content-between align-items-center pt-2 border-top mt-3">
                    <span className="text-muted small" style={{ fontSize: '0.72rem' }}>Content-Type: application/json</span>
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
          TAB 3: DOCUMENT OCR & KYC EXTRACTION
          ====================================================================== */}
      {activeTab === 'ocr' && (
        <div>
          <div className="card border-0 shadow-sm p-4 mb-4" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
              <div className="d-flex align-items-center gap-2">
                <span className="badge bg-success px-2 py-1 font-monospace fw-bold">POST</span>
                <span className="fw-bold font-monospace text-dark">/api/documents</span>
                <span className="text-muted small ms-2">— Upload & Extract Identity Document</span>
              </div>
              <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle font-monospace small">Requires X-API-KEY or Bearer Token</span>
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

            {/* VISIBLE cURL CODE BLOCK */}
            <div className="mt-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>Ready-to-Run cURL Command</span>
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
        </div>
      )}

      {/* ======================================================================
          TAB 4: BATCH PDF JOBS (ASYNC PROCESSING WITH VISIBLE CURLS)
          ====================================================================== */}
      {activeTab === 'pdfjobs' && (
        <div>
          <div className="card border-0 shadow-sm p-4 mb-4" style={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <h5 className="fw-bold text-dark mb-2">Async PDF Processing Jobs Architecture</h5>
            <p className="text-secondary small mb-3">
              For large batches or background server tasks, you can submit an async job which returns a <code>jobId</code>, then poll for status and download the output.
            </p>

            <div className="row g-3">
              <div className="col-lg-6">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>1. Check Job Status cURL</span>
                  <button
                    className="btn btn-sm btn-link text-decoration-none p-0 text-danger fw-bold"
                    onClick={() => handleCopy('statusCurl', `curl -X GET "http://localhost:8085/api/v1/jobs/{jobId}" \\
  -H "X-API-KEY: ${mobileApiKey}"`)}
                  >
                    <i className="bi bi-clipboard me-1"></i>
                    {copiedId === 'statusCurl' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.78rem' }}>
{`curl -X GET "http://localhost:8085/api/v1/jobs/{jobId}" \\
  -H "X-API-KEY: ${mobileApiKey}"`}
                </pre>
              </div>

              <div className="col-lg-6">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>2. Download Output File cURL</span>
                  <button
                    className="btn btn-sm btn-link text-decoration-none p-0 text-danger fw-bold"
                    onClick={() => handleCopy('downloadCurl', `curl -O -J -X GET "http://localhost:8085/api/v1/jobs/{jobId}/download" \\
  -H "X-API-KEY: ${mobileApiKey}"`)}
                  >
                    <i className="bi bi-clipboard me-1"></i>
                    {copiedId === 'downloadCurl' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <pre className="p-3 bg-dark text-white rounded-3 font-monospace small mb-0" style={{ fontSize: '0.78rem' }}>
{`curl -O -J -X GET "http://localhost:8085/api/v1/jobs/{jobId}/download" \\
  -H "X-API-KEY: ${mobileApiKey}"`}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          TAB 5: AUTHENTICATION & LIVE TOKENS (WITH VISIBLE CURLS)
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
                <h3 className="fw-bold text-white mb-2">Generate Live Test Token</h3>
                <p className="text-slate-300 small mb-3">
                  Mobile applications can authenticate either via a static API Key in <code className="text-info bg-dark px-2 py-1 rounded">X-API-KEY: {mobileApiKey}</code> or by generating a JWT bearer token via credentials.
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
// HELPER CODE SNIPPET GENERATOR FOR MOBILE
// ============================================================================
function getMobileCodeSnippet(lang: 'swift' | 'kotlin' | 'flutter' | 'reactnative' | 'curl'): string {
  switch (lang) {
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

  /// Converts Word (.docx) to PDF and returns the local saved File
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

    case 'curl':
      return `# Test Word to PDF conversion directly from terminal
curl -X POST "http://localhost:8085/api/v1/convert/direct/word-to-pdf" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@sample.docx" \\
  -o converted.pdf

# Test Image to PDF conversion
curl -X POST "http://localhost:8085/api/v1/convert/direct/image-to-pdf" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "files=@photo1.jpg" \\
  -F "files=@photo2.png" \\
  -o combined.pdf`;
  }
}

// ============================================================================
// DIRECT CONVERTER ENDPOINTS DEFINITIONS (WITH READY-TO-RUN CURLS)
// ============================================================================
const DIRECT_CONVERTERS = [
  {
    id: 'word-to-pdf',
    name: 'Word to PDF',
    desc: 'Converts DOCX and DOC documents into high-fidelity searchable PDF files.',
    endpoint: '/api/v1/convert/direct/word-to-pdf',
    field: 'file',
    accepts: '.docx, .doc',
    returns: 'application/pdf',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/word-to-pdf" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@document.docx" \\
  -o converted.pdf`,
  },
  {
    id: 'image-to-pdf',
    name: 'Image to PDF',
    desc: 'Combines one or multiple JPG, PNG, and WebP images into a single formatted PDF document.',
    endpoint: '/api/v1/convert/direct/image-to-pdf',
    field: 'files',
    accepts: '.jpg, .png, .webp',
    returns: 'application/pdf',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/image-to-pdf" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "files=@page1.jpg" \\
  -F "files=@page2.png" \\
  -o combined.pdf`,
  },
  {
    id: 'pdf-to-images',
    name: 'PDF to Images',
    desc: 'Renders PDF pages into crisp JPEG images (or a ZIP archive for multi-page documents).',
    endpoint: '/api/v1/convert/direct/pdf-to-images',
    field: 'file',
    accepts: '.pdf',
    returns: 'image/jpeg or zip',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/pdf-to-images" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@document.pdf" \\
  -o output_images.zip`,
  },
  {
    id: 'html-to-pdf',
    name: 'HTML to PDF',
    desc: 'Converts HTML code snippets or uploaded HTML documents directly into formatted PDF pages.',
    endpoint: '/api/v1/convert/direct/html-to-pdf',
    field: 'file (or param: html)',
    accepts: '.html or text',
    returns: 'application/pdf',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/html-to-pdf" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@invoice.html" \\
  -o invoice.pdf`,
  },
  {
    id: 'compress-pdf',
    name: 'Compress PDF',
    desc: 'Optimizes embedded raster images and compresses streams to reduce PDF file size.',
    endpoint: '/api/v1/convert/direct/compress-pdf',
    field: 'file',
    accepts: '.pdf',
    params: 'targetSizeKb (optional)',
    returns: 'application/pdf',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/compress-pdf?targetSizeKb=500" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@large_document.pdf" \\
  -o compressed.pdf`,
  },
  {
    id: 'compress-image',
    name: 'Compress Image',
    desc: 'Compresses JPG, PNG, and WebP images with adjustable quality or target file size.',
    endpoint: '/api/v1/convert/direct/compress-image',
    field: 'files',
    accepts: '.jpg, .png, .webp',
    params: 'quality (0.1 to 1.0)',
    returns: 'image/jpeg or zip',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/compress-image?quality=0.7" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "files=@photo.jpg" \\
  -o compressed.jpg`,
  },
  {
    id: 'merge-pdf',
    name: 'Merge PDF',
    desc: 'Merges multiple separate PDF files into a single continuous unified document.',
    endpoint: '/api/v1/convert/direct/merge',
    field: 'files',
    accepts: 'multiple .pdf',
    returns: 'application/pdf',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/merge" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "files=@part1.pdf" \\
  -F "files=@part2.pdf" \\
  -o merged.pdf`,
  },
  {
    id: 'split-pdf',
    name: 'Split PDF',
    desc: 'Splits a PDF by page ranges (e.g. 1-3, 4-5) or extracts single pages.',
    endpoint: '/api/v1/convert/direct/split',
    field: 'file',
    accepts: '.pdf',
    params: 'ranges="1-2,3-5"',
    returns: 'application/pdf or zip',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/split?ranges=1-2,3-5" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@multipage.pdf" \\
  -o split_documents.zip`,
  },
  {
    id: 'crop-pdf',
    name: 'Crop PDF',
    desc: 'Trims margins and resizes bounding boxes on all or targeted PDF pages.',
    endpoint: '/api/v1/convert/direct/crop',
    field: 'file',
    accepts: '.pdf',
    params: 'top, bottom, left, right',
    returns: 'application/pdf',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/crop?top=20&bottom=20&left=20&right=20" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@document.pdf" \\
  -o cropped.pdf`,
  },
  {
    id: 'rotate-pdf',
    name: 'Rotate PDF',
    desc: 'Rotates PDF pages by 90, 180, or 270 degrees clockwise.',
    endpoint: '/api/v1/convert/direct/rotate',
    field: 'file',
    accepts: '.pdf',
    params: 'degrees=90',
    returns: 'application/pdf',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/rotate?degrees=90" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@document.pdf" \\
  -o rotated.pdf`,
  },
  {
    id: 'delete-pages',
    name: 'Delete PDF Pages',
    desc: 'Removes specific pages from a PDF document by 1-based page numbers.',
    endpoint: '/api/v1/convert/direct/delete-pages',
    field: 'file',
    accepts: '.pdf',
    params: 'pages="2,4"',
    returns: 'application/pdf',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/delete-pages?pages=2,4" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@document.pdf" \\
  -o pages_deleted.pdf`,
  },
  {
    id: 'extract-pages',
    name: 'Extract PDF Pages',
    desc: 'Pulls out specific pages to construct a new trimmed PDF document.',
    endpoint: '/api/v1/convert/direct/extract-pages',
    field: 'file',
    accepts: '.pdf',
    params: 'pages="1,3,5"',
    returns: 'application/pdf',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/extract-pages?pages=1,3,5" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@document.pdf" \\
  -o extracted.pdf`,
  },
  {
    id: 'organize-pdf',
    name: 'Organize / Reorder PDF',
    desc: 'Re-arranges page sequence order according to a specified sequence array.',
    endpoint: '/api/v1/convert/direct/organize',
    field: 'file',
    accepts: '.pdf',
    params: 'order="3,1,2"',
    returns: 'application/pdf',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/organize?order=3,1,2" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@document.pdf" \\
  -o reordered.pdf`,
  },
  {
    id: 'protect-pdf',
    name: 'Protect PDF (Password)',
    desc: 'Encrypts a PDF with standard AES user password protection.',
    endpoint: '/api/v1/convert/direct/protect',
    field: 'file',
    accepts: '.pdf',
    params: 'password="KuwyPass123"',
    returns: 'application/pdf',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/protect?password=KuwyPass123" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@document.pdf" \\
  -o protected.pdf`,
  },
  {
    id: 'unlock-pdf',
    name: 'Unlock PDF',
    desc: 'Removes password protection and security restrictions from an encrypted PDF.',
    endpoint: '/api/v1/convert/direct/unlock',
    field: 'file',
    accepts: '.pdf',
    params: 'password="KuwyPass123"',
    returns: 'application/pdf',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/unlock?password=KuwyPass123" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@protected.pdf" \\
  -o unlocked.pdf`,
  },
  {
    id: 'watermark-pdf',
    name: 'Watermark PDF',
    desc: 'Overlays a semi-transparent text watermark across every page of a PDF.',
    endpoint: '/api/v1/convert/direct/watermark',
    field: 'file',
    accepts: '.pdf',
    params: 'text="CONFIDENTIAL"',
    returns: 'application/pdf',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/watermark?text=CONFIDENTIAL" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@document.pdf" \\
  -o watermarked.pdf`,
  },
  {
    id: 'page-numbers',
    name: 'Add Page Numbers',
    desc: 'Stamps dynamic page numbers (e.g. Page 1 of 5) at the bottom or top of each page.',
    endpoint: '/api/v1/convert/direct/page-numbers',
    field: 'file',
    accepts: '.pdf',
    params: 'position=bottom-right',
    returns: 'application/pdf',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/page-numbers?position=bottom-right" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@document.pdf" \\
  -o numbered.pdf`,
  },
  {
    id: 'edit-pdf',
    name: 'Edit PDF Annotations',
    desc: 'Stamps text, notes, or annotations at specified x, y coordinate offsets.',
    endpoint: '/api/v1/convert/direct/edit-pdf',
    field: 'file',
    accepts: '.pdf',
    params: 'text, x, y, fontSize, color',
    returns: 'application/pdf',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/edit-pdf?text=APPROVED&x=50&y=720&fontSize=16&color=%230055ff" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@document.pdf" \\
  -o edited.pdf`,
  },
  {
    id: 'image-to-text',
    name: 'Image to Text (OCR)',
    desc: 'Optical character recognition extracting text from camera receipts, documents, or photos.',
    endpoint: '/api/v1/convert/direct/image-to-text',
    field: 'files',
    accepts: '.jpg, .png',
    params: 'language=eng',
    returns: 'application/json or text',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/image-to-text?language=eng" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "files=@receipt.jpg"`,
  },
  {
    id: 'scanned-pdf-ocr',
    name: 'Scanned PDF OCR',
    desc: 'Runs full-page OCR across every page in a scanned PDF to extract readable text.',
    endpoint: '/api/v1/convert/direct/ocr',
    field: 'file',
    accepts: '.pdf',
    params: 'language=eng',
    returns: 'application/json or text',
    curl: `curl -X POST "http://localhost:8085/api/v1/convert/direct/ocr?language=eng" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -F "file=@scanned_doc.pdf"`,
  },
];

// ============================================================================
// DEVELOPER DATA CONVERTERS DEFINITIONS
// ============================================================================
const DEV_CONVERTERS = [
  {
    id: 'json-to-csv',
    name: 'JSON to CSV Converter',
    desc: 'Converts arrays of JSON objects into tabular comma-separated values (CSV) with automatic header detection.',
    endpoint: '/api/v1/converters/json-to-csv',
    sampleReq: `{\n  "json": "[{\\"id\\":1,\\"name\\":\\"Kuwy\\",\\"role\\":\\"Admin\\"},{\\"id\\":2,\\"name\\":\\"User\\",\\"role\\":\\"Member\\"}]"\n}`,
    sampleRes: `{\n  "success": true,\n  "csv": "id,name,role\\n1,Kuwy,Admin\\n2,User,Member\\n",\n  "rows": 2\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/converters/json-to-csv" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -H "Content-Type: application/json" \\
  -d '{"json":"[{\\"id\\":1,\\"name\\":\\"Kuwy\\"},{\\"id\\":2,\\"name\\":\\"Mobile\\"}]"}'`,
  },
  {
    id: 'csv-to-json',
    name: 'CSV to JSON Converter',
    desc: 'Parses tabular CSV strings into structured JSON object arrays.',
    endpoint: '/api/v1/converters/csv-to-json',
    sampleReq: `{\n  "csv": "id,name,city\\n101,John,Chennai\\n102,David,Bengaluru"\n}`,
    sampleRes: `{\n  "success": true,\n  "count": 2,\n  "data": [\n    {"id": "101", "name": "John", "city": "Chennai"},\n    {"id": "102", "name": "David", "city": "Bengaluru"}\n  ]\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/converters/csv-to-json" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -H "Content-Type: application/json" \\
  -d '{"csv":"id,name\\n1,Kuwy\\n2,Mobile"}'`,
  },
  {
    id: 'base64-encode',
    name: 'Base64 Encoder',
    desc: 'Encodes raw UTF-8 text strings into standard RFC 4648 Base64 strings.',
    endpoint: '/api/v1/converters/base64-encode',
    sampleReq: `{\n  "text": "Hello Kuwy Mobile Team!"\n}`,
    sampleRes: `{\n  "success": true,\n  "encoded": "SGVsbG8gS3V3eSBNb2JpbGUgVGVhbSE="\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/converters/base64-encode" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -H "Content-Type: application/json" \\
  -d '{"text":"Hello Kuwy Mobile!"}'`,
  },
  {
    id: 'base64-decode',
    name: 'Base64 Decoder',
    desc: 'Decodes Base64 encoded strings back into clean UTF-8 text.',
    endpoint: '/api/v1/converters/base64-decode',
    sampleReq: `{\n  "encoded": "SGVsbG8gS3V3eSBNb2JpbGUgVGVhbSE="\n}`,
    sampleRes: `{\n  "success": true,\n  "decoded": "Hello Kuwy Mobile Team!"\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/converters/base64-decode" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -H "Content-Type: application/json" \\
  -d '{"encoded":"SGVsbG8gS3V3eSBNb2JpbGUh"}'`,
  },
  {
    id: 'hash-generator',
    name: 'Cryptographic Hash Generator',
    desc: 'Computes SHA-256, SHA-512, MD5, or SHA-1 hashes for payload integrity verification.',
    endpoint: '/api/v1/converters/hash',
    sampleReq: `{\n  "text": "verify-me",\n  "algorithm": "SHA-256"\n}`,
    sampleRes: `{\n  "success": true,\n  "hash": "86c4d74090f98ad12e1278d56cbb1927182b8614066f6eefd8343a427bb9ec7e",\n  "algorithm": "SHA-256"\n}`,
    curl: `curl -X POST "http://localhost:8085/api/v1/converters/hash" \\
  -H "X-API-KEY: kuwy_mobile_live_key_2026" \\
  -H "Content-Type: application/json" \\
  -d '{"text":"verify-me","algorithm":"SHA-256"}'`,
  },
];
