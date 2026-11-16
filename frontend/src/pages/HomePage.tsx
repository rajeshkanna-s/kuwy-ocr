import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  FileText,
  ScanText,
  Layers,
  ShieldCheck,
  Cpu,
  Calculator,
  FolderGit2,
  ArrowRight,
  Sparkles,
  Zap,
  Lock,
  Code2,
  TrendingUp,
  BarChart3,
  Key,
  FileDown,
  Merge,
  Scissors,
  FileSignature,
  Database,
  Copy,
  Check,
  ExternalLink,
  Shield,
  Activity,
  ArrowUpRight,
  Receipt,
  Landmark,
  Image as ImageIcon,
  Compass,
  ChevronRight,
  X,
  FileSpreadsheet
} from 'lucide-react';
import { getStoredUser } from '../services/api';
import type { UserProfile } from '../types';
import { PDF_TOOLS } from './PdfToolsHubPage';

// ── KYC Document Types ──
const KYC_DOCS = [
  { id: 'AADHAR_CARD', name: 'Aadhaar Card', icon: 'bi-person-badge', desc: '12-digit UIDAI, DOB, address & gender', color: '#2563eb' },
  { id: 'PAN_CARD', name: 'PAN Card', icon: 'bi-credit-card-2-front', desc: '10-char alphanumeric ITD number & name', color: '#4f46e5' },
  { id: 'RC_COPY', name: 'RC Book Copy', icon: 'bi-car-front', desc: 'Registration, Chassis & Engine numbers', color: '#7c3aed' },
  { id: 'VOTER_ID', name: 'Voter ID (EPIC)', icon: 'bi-person-vcard', desc: 'EPIC number, elector name & assembly', color: '#0891b2' },
  { id: 'PASSPORT', name: 'Passport', icon: 'bi-passport', desc: 'Passport number, nationality & MRZ lines', color: '#059669' },
  { id: 'LICENCE_COPY', name: 'Driving Licence', icon: 'bi-card-heading', desc: 'DL number, validity & vehicle classes', color: '#d97706' },
  { id: 'INVOICE_BILL', name: 'Invoice / Bill', icon: 'bi-receipt', desc: 'Invoice number, GSTIN, line items & total', color: '#e11d48' },
  { id: 'DO_COPY', name: 'Delivery Order', icon: 'bi-truck', desc: 'DO number, dealer details & vehicle specs', color: '#0d9488' }
];

// ── Financial & Tax Highlights ──
const POPULAR_CALCULATORS = [
  { id: 'income-tax-estimator', title: 'Income Tax Estimator', desc: 'Calculate FY 2024-25 & 2025-26 tax liability', icon: FileSpreadsheet, path: '/tools/business-tax/income-tax-estimator', badge: 'Tax 2025' },
  { id: 'tax-compare', title: 'Old vs New Tax Regime', desc: 'Side-by-side comparison with deductions analysis', icon: BarChart3, path: '/tools/business-tax/tax-compare', badge: 'High Value' },
  { id: 'gst-vat-calculator', title: 'GST / VAT Calculator', desc: 'Calculate CGST, SGST, IGST and total invoice value', icon: Receipt, path: '/tools/business-tax/gst-vat-calculator', badge: 'GSTIN' },
  { id: 'loan-calculator', title: 'Loan & EMI Calculator', desc: 'Detailed EMI breakdown with amortization schedules', icon: Landmark, path: '/tools/loans-emi/loan-calculator', badge: 'Financial' },
  { id: 'precious-metals-calculator', title: 'Live Gold & Silver (IBJA)', desc: 'Official 24K, 22K 916 gold & GST jewellery billing', icon: TrendingUp, path: '/tools/investments/precious-metals-calculator', badge: 'Live IBJA' },
  { id: 'sip-calculator', title: 'SIP Mutual Fund Calculator', desc: 'Estimate wealth growth with compound interest graphs', icon: Calculator, path: '/tools/investments/sip-calculator', badge: 'Investments' }
];

// ── Developer Utilities Highlights ──
const POPULAR_DEV_TOOLS = [
  { id: 'dev-jwt-decoder', title: 'JWT Token Inspector', desc: 'Decode header, payload & inspect expiration', icon: Key, path: '/tools/dev-toolkit/dev-jwt-decoder', badge: 'Auth' },
  { id: 'dev-json-formatter', title: 'JSON Formatter & Validator', desc: 'Prettify, minify, validate and fix messy JSON', icon: Code2, path: '/tools/dev-toolkit/dev-json-formatter', badge: 'JSON' },
  { id: 'dev-json-comparator', title: 'JSON Diff & Comparator', desc: 'Find structural differences between two JSON payloads', icon: Layers, path: '/tools/dev-toolkit/dev-json-comparator', badge: 'Diff' },
  { id: 'dev-base64', title: 'Base64 Encoder / Decoder', desc: 'Encode and decode plain text, tokens, and payloads', icon: Cpu, path: '/tools/dev-toolkit/dev-base64', badge: 'Encode' },
  { id: 'dev-sql-formatter', title: 'SQL Query Prettifier', desc: 'Format complex SQL queries with syntax clarity', icon: Database, path: '/tools/dev-toolkit/dev-sql-formatter', badge: 'Database' },
  { id: 'dev-regex-tester', title: 'Regex Pattern Tester', desc: 'Test regular expressions with real-time match highlights', icon: Zap, path: '/tools/dev-toolkit/dev-regex-tester', badge: 'Patterns' }
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(getStoredUser());
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | 'ocr' | 'pdf' | 'tax' | 'dev'>('all');
  const [copiedCurl, setCopiedCurl] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setCurrentUser(getStoredUser());
  }, []);

  // Quick keyboard shortcut (/) to focus search input
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== searchInputRef.current) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Aggregate searchable items
  const allSearchableTools = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      desc: string;
      category: 'ocr' | 'pdf' | 'tax' | 'dev';
      categoryLabel: string;
      path: string;
      iconType: 'bs' | 'lucide';
      iconName?: string;
      IconComponent?: React.FC<{ size?: number; className?: string }>;
      badge?: string;
    }> = [];

    // 1. OCR items
    KYC_DOCS.forEach(doc => {
      items.push({
        id: `ocr-${doc.id}`,
        title: `${doc.name} OCR & Extraction`,
        desc: doc.desc,
        category: 'ocr',
        categoryLabel: 'Document OCR',
        path: `/ocr?type=${doc.id}`,
        iconType: 'bs',
        iconName: doc.icon,
        badge: 'OCR 5.13'
      });
    });

    // 2. PDF Tools
    PDF_TOOLS.forEach(tool => {
      items.push({
        id: `pdf-${tool.id}`,
        title: tool.title,
        desc: tool.description,
        category: 'pdf',
        categoryLabel: `PDF: ${tool.category}`,
        path: `/pdf-tools/${tool.id}`,
        iconType: 'bs',
        iconName: tool.icon,
        badge: tool.badge || 'PDF Tool'
      });
    });

    // 3. Calculators
    POPULAR_CALCULATORS.forEach(calc => {
      items.push({
        id: `calc-${calc.id}`,
        title: calc.title,
        desc: calc.desc,
        category: 'tax',
        categoryLabel: 'Financial & Tax Suite',
        path: calc.path,
        iconType: 'lucide',
        IconComponent: calc.icon,
        badge: calc.badge
      });
    });

    // 4. Dev Tools
    POPULAR_DEV_TOOLS.forEach(tool => {
      items.push({
        id: `dev-${tool.id}`,
        title: tool.title,
        desc: tool.desc,
        category: 'dev',
        categoryLabel: 'Developer Toolkit',
        path: tool.path,
        iconType: 'lucide',
        IconComponent: tool.icon,
        badge: tool.badge
      });
    });

    return items;
  }, []);

  // Filtered search results
  const filteredTools = useMemo(() => {
    let list = allSearchableTools;
    if (activeCategory !== 'all') {
      list = list.filter(item => item.category === activeCategory);
    }
    if (!searchQuery.trim()) return list;

    const q = searchQuery.toLowerCase().trim();
    return list.filter(item =>
      item.title.toLowerCase().includes(q) ||
      item.desc.toLowerCase().includes(q) ||
      item.categoryLabel.toLowerCase().includes(q)
    );
  }, [allSearchableTools, searchQuery, activeCategory]);

  const copyCurl = () => {
    const curl = `curl -X POST "http://localhost:8085/api/documents" \\
  -H "Authorization: Bearer <TOKEN>" \\
  -H "X-Client-Source: API" \\
  -F "file=@document.pdf" \\
  -F "documentType=AADHAR_CARD" \\
  -F "language=eng"`;
    navigator.clipboard.writeText(curl);
    setCopiedCurl(true);
    setTimeout(() => setCopiedCurl(false), 2200);
  };

  return (
    <div className="w-100 min-vh-100 bg-slate-50 text-slate-800 pb-5" style={{ overflowX: 'clip' }}>
      {/* ── Authenticated User Welcome Bar ── */}
      {currentUser && (
        <section className="bg-white border-bottom border-slate-200 py-2.5 px-3 px-md-4">
          <div className="container-xl d-flex flex-wrap align-items-center justify-content-between gap-2">
            <div className="d-flex align-items-center gap-2">
              <span className="badge bg-danger-subtle text-danger border border-danger-subtle fw-semibold px-2 py-1 rounded-pill small">
                {currentUser.role === 'ROLE_ADMIN' ? 'Administrator' : 'Verified User'}
              </span>
              <span className="small text-slate-700">
                Welcome back, <strong className="text-slate-900">{currentUser.name}</strong> ({currentUser.email})
              </span>
            </div>
            <div className="d-flex align-items-center gap-2">
              {currentUser.role === 'ROLE_ADMIN' ? (
                <Link to="/documents" className="btn btn-sm btn-outline-secondary rounded-pill px-3 py-1 small fw-semibold">
                  <i className="bi bi-folder2-open me-1 text-primary"></i> My Repository
                </Link>
              ) : (
                <Link to="/my-documents" className="btn btn-sm btn-outline-secondary rounded-pill px-3 py-1 small fw-semibold">
                  <i className="bi bi-clock-history me-1 text-primary"></i> My Recent Uploads
                </Link>
              )}
              <Link to="/ocr" className="btn btn-sm btn-danger rounded-pill px-3 py-1 small fw-semibold shadow-xs">
                <i className="bi bi-cloud-arrow-up me-1"></i> Upload Document
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* ── HERO SECTION ── */}
      <section
        className="position-relative pt-4 pt-md-5 pb-4 pb-md-5 px-3 px-md-4 border-bottom border-slate-200"
        style={{
          backgroundImage: 'linear-gradient(180deg, rgba(255, 255, 255, 0.88) 0%, rgba(248, 250, 252, 0.96) 100%), url("/hero-bg.jpg")',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
        }}
      >
        <div className="container-xl">
          <div className="row align-items-center g-4 g-lg-5">
            <div className="col-12 col-lg-7">
              {/* Headline */}
              <h1 className="display-5 fw-black text-slate-900 mb-2.5 tracking-tight" style={{ fontWeight: 800, lineHeight: 1.15 }}>
                Document OCR & 25+ PDF Tools
              </h1>

              {/* Subheading — Simple & Short */}
              <p className="lead text-slate-600 mb-4 fs-6" style={{ lineHeight: 1.5, maxWidth: '540px' }}>
                Fast text extraction for Indian KYC cards, complete PDF operations, and business utilities.
              </p>

              {/* Quick Action CTAs */}
              <div className="d-flex flex-wrap gap-2.5">
                <Link
                  to="/ocr"
                  className="btn btn-danger btn-lg px-4 py-2.5 rounded-pill fw-bold d-inline-flex align-items-center gap-2 shadow-sm text-decoration-none"
                  style={{ fontSize: '0.98rem' }}
                >
                  <i className="bi bi-file-earmark-person-fill"></i>
                  <span>Launch OCR</span>
                  <ArrowRight size={17} />
                </Link>

                <Link
                  to="/pdf-tools"
                  className="btn btn-outline-dark btn-lg px-4 py-2.5 rounded-pill fw-semibold d-inline-flex align-items-center gap-2 text-decoration-none"
                  style={{ fontSize: '0.98rem' }}
                >
                  <i className="bi bi-grid-fill text-danger"></i>
                  <span>25+ PDF Tools</span>
                </Link>

                <Link
                  to="/tools"
                  className="btn btn-outline-secondary btn-lg px-3.5 py-2.5 rounded-pill fw-semibold d-inline-flex align-items-center gap-2 text-decoration-none"
                  style={{ fontSize: '0.98rem' }}
                >
                  <Cpu size={17} className="text-primary" />
                  <span>Calculators & Dev</span>
                </Link>
              </div>
            </div>

            {/* Hero Interactive Card / Quick Launchpad — Professional Light Theme */}
            <div className="col-12 col-lg-5">
              <div
                className="bg-white rounded-4 p-4 shadow-sm border border-slate-200 position-relative"
                style={{
                  boxShadow: '0 8px 24px -4px rgba(15, 23, 42, 0.08), 0 4px 8px -2px rgba(15, 23, 42, 0.04)',
                }}
              >
                <div className="d-flex align-items-center justify-content-between mb-3 pb-3 border-bottom border-slate-100">
                  <div className="d-flex align-items-center gap-2">
                    <div
                      className="rounded-3 bg-danger d-flex align-items-center justify-content-center text-white"
                      style={{
                        width: 34,
                        height: 34,
                        boxShadow: '0 2px 6px rgba(229, 50, 45, 0.25)',
                      }}
                    >
                      <Zap size={18} />
                    </div>
                    <div>
                      <h3 className="h6 mb-0 text-slate-900 fw-bold">Kuwy Universal Quick Jump</h3>
                      <span className="small text-slate-500" style={{ fontSize: '0.75rem' }}>Instant access to all 50+ tools</span>
                    </div>
                  </div>
                </div>

                {/* Quick Shortcuts Grid */}
                <div className="row g-2 mb-3">
                  <div className="col-6">
                    <Link
                      to="/ocr?type=AADHAR_CARD"
                      className="d-block p-2.5 rounded-3 bg-slate-50 text-decoration-none border border-slate-200 text-slate-800 transition"
                      style={{ transition: 'all 0.15s ease' }}
                    >
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <i className="bi bi-person-badge text-primary fs-6"></i>
                        <span className="fw-semibold small text-slate-900">Aadhaar OCR</span>
                      </div>
                      <span className="text-slate-500 d-block" style={{ fontSize: '0.72rem' }}>12-digit UID & Name</span>
                    </Link>
                  </div>

                  <div className="col-6">
                    <Link
                      to="/ocr?type=PAN_CARD"
                      className="d-block p-2.5 rounded-3 bg-slate-50 text-decoration-none border border-slate-200 text-slate-800 transition"
                      style={{ transition: 'all 0.15s ease' }}
                    >
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <i className="bi bi-credit-card-2-front text-indigo-600 fs-6"></i>
                        <span className="fw-semibold small text-slate-900">PAN Card OCR</span>
                      </div>
                      <span className="text-slate-500 d-block" style={{ fontSize: '0.72rem' }}>10-char ITD Number</span>
                    </Link>
                  </div>

                  <div className="col-6">
                    <Link
                      to="/pdf-tools/merge"
                      className="d-block p-2.5 rounded-3 bg-slate-50 text-decoration-none border border-slate-200 text-slate-800 transition"
                      style={{ transition: 'all 0.15s ease' }}
                    >
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <Merge size={15} className="text-blue-600" />
                        <span className="fw-semibold small text-slate-900">Merge PDF</span>
                      </div>
                      <span className="text-slate-500 d-block" style={{ fontSize: '0.72rem' }}>Multi-file combine</span>
                    </Link>
                  </div>

                  <div className="col-6">
                    <Link
                      to="/pdf-tools/compress"
                      className="d-block p-2.5 rounded-3 bg-slate-50 text-decoration-none border border-slate-200 text-slate-800 transition"
                      style={{ transition: 'all 0.15s ease' }}
                    >
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <FileDown size={15} className="text-emerald-600" />
                        <span className="fw-semibold small text-slate-900">Compress PDF</span>
                      </div>
                      <span className="text-slate-500 d-block" style={{ fontSize: '0.72rem' }}>Shrink size up to 80%</span>
                    </Link>
                  </div>

                  <div className="col-6">
                    <Link
                      to="/tools/business-tax/tax-compare"
                      className="d-block p-2.5 rounded-3 bg-slate-50 text-decoration-none border border-slate-200 text-slate-800 transition"
                      style={{ transition: 'all 0.15s ease' }}
                    >
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <BarChart3 size={15} className="text-amber-600" />
                        <span className="fw-semibold small text-slate-900">Tax Compare</span>
                      </div>
                      <span className="text-slate-500 d-block" style={{ fontSize: '0.72rem' }}>Old vs New 2025-26</span>
                    </Link>
                  </div>

                  <div className="col-6">
                    <Link
                      to="/tools/dev-toolkit/dev-jwt-decoder"
                      className="d-block p-2.5 rounded-3 bg-slate-50 text-decoration-none border border-slate-200 text-slate-800 transition"
                      style={{ transition: 'all 0.15s ease' }}
                    >
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <Key size={15} className="text-rose-600" />
                        <span className="fw-semibold small text-slate-900">JWT Inspector</span>
                      </div>
                      <span className="text-slate-500 d-block" style={{ fontSize: '0.72rem' }}>Claims & Expiry</span>
                    </Link>
                  </div>
                </div>

                {/* API Quick Preview (Admin Only) */}
                {currentUser?.role === 'ROLE_ADMIN' && (
                  <div className="p-2.5 rounded-3 bg-slate-50 border border-slate-200 d-flex align-items-center justify-content-between">
                    <div className="d-flex align-items-center gap-2 overflow-hidden">
                      <Code2 size={16} className="text-slate-500 flex-shrink-0" />
                      <span className="font-monospace small text-slate-700 text-truncate" style={{ fontSize: '0.75rem' }}>
                        POST /api/documents • Bearer JWT
                      </span>
                    </div>
                    <Link to="/api-docs" className="btn btn-xs btn-outline-secondary rounded-pill px-2.5 py-0.5 text-nowrap" style={{ fontSize: '0.72rem' }}>
                      Docs API
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── SEARCH & INTERACTIVE CAPABILITY DIRECTORY ── */}
      <section className="py-4 py-md-5 px-3 px-md-4">
        <div className="container-xl">
          {/* Section Header with Live Search */}
          <div className="row justify-content-between align-items-end g-3 mb-4">
            <div className="col-12 col-md-6">
              <h2 className="h4 fw-bold text-slate-900 mb-1">Explore Kuwy Platform Capabilities</h2>
              <p className="text-slate-600 mb-0 small">
                Choose a category or search instantly across 50+ OCR models, PDF workflows, calculators, and engineering tools.
              </p>
            </div>

            {/* Instant Search Input */}
            <div className="col-12 col-md-5 col-lg-4">
              <div className="position-relative">
                <Search size={18} className="position-absolute text-slate-400" style={{ left: '14px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  ref={searchInputRef}
                  type="text"
                  className="form-control rounded-pill ps-5 pe-5 py-2.5 border-slate-300 shadow-xs"
                  placeholder="Search tools (Press '/' to focus)..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  style={{ fontSize: '0.9rem' }}
                />
                {searchQuery ? (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="btn btn-link position-absolute p-0 text-slate-400"
                    style={{ right: '14px', top: '50%', transform: 'translateY(-50%)' }}
                    aria-label="Clear search"
                  >
                    <X size={16} />
                  </button>
                ) : (
                  <span
                    className="position-absolute badge bg-slate-200 text-slate-600 border border-slate-300 px-1.5 py-0.5 rounded font-monospace small"
                    style={{ right: '14px', top: '50%', transform: 'translateY(-50%)', fontSize: '0.68rem' }}
                  >
                    /
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Category Filter Pills (Mobile Scrollable) */}
          <div className="d-flex gap-2 overflow-x-auto pb-2 mb-4 scrollbar-none" style={{ WebkitOverflowScrolling: 'touch' }}>
            <button
              onClick={() => setActiveCategory('all')}
              className={`btn btn-sm rounded-pill px-3 py-1.5 fw-semibold text-nowrap d-inline-flex align-items-center gap-1.5 ${activeCategory === 'all'
                  ? 'btn-danger text-white shadow-xs'
                  : 'btn-outline-secondary bg-white text-slate-700 border-slate-200'
                }`}
            >
              <Compass size={15} />
              <span>All Capabilities ({allSearchableTools.length})</span>
            </button>

            <button
              onClick={() => setActiveCategory('ocr')}
              className={`btn btn-sm rounded-pill px-3 py-1.5 fw-semibold text-nowrap d-inline-flex align-items-center gap-1.5 ${activeCategory === 'ocr'
                  ? 'btn-danger text-white shadow-xs'
                  : 'btn-outline-secondary bg-white text-slate-700 border-slate-200'
                }`}
            >
              <i className="bi bi-file-earmark-person-fill"></i>
              <span>Document OCR ({KYC_DOCS.length})</span>
            </button>

            <button
              onClick={() => setActiveCategory('pdf')}
              className={`btn btn-sm rounded-pill px-3 py-1.5 fw-semibold text-nowrap d-inline-flex align-items-center gap-1.5 ${activeCategory === 'pdf'
                  ? 'btn-danger text-white shadow-xs'
                  : 'btn-outline-secondary bg-white text-slate-700 border-slate-200'
                }`}
            >
              <i className="bi bi-file-earmark-pdf-fill"></i>
              <span>PDF Suite (25+)</span>
            </button>

            <button
              onClick={() => setActiveCategory('tax')}
              className={`btn btn-sm rounded-pill px-3 py-1.5 fw-semibold text-nowrap d-inline-flex align-items-center gap-1.5 ${activeCategory === 'tax'
                  ? 'btn-danger text-white shadow-xs'
                  : 'btn-outline-secondary bg-white text-slate-700 border-slate-200'
                }`}
            >
              <Calculator size={15} />
              <span>Financial & Tax ({POPULAR_CALCULATORS.length})</span>
            </button>

            <button
              onClick={() => setActiveCategory('dev')}
              className={`btn btn-sm rounded-pill px-3 py-1.5 fw-semibold text-nowrap d-inline-flex align-items-center gap-1.5 ${activeCategory === 'dev'
                  ? 'btn-danger text-white shadow-xs'
                  : 'btn-outline-secondary bg-white text-slate-700 border-slate-200'
                }`}
            >
              <Cpu size={15} />
              <span>Developer Toolkit ({POPULAR_DEV_TOOLS.length})</span>
            </button>
          </div>

          {/* Search Result Counter (when searching) */}
          {searchQuery && (
            <div className="mb-3 small text-slate-600">
              Found <strong className="text-slate-900">{filteredTools.length}</strong> tools matching "<strong>{searchQuery}</strong>"
            </div>
          )}

          {/* Tool Cards Grid */}
          <div className="row g-3 g-md-4">
            {filteredTools.slice(0, 16).map(tool => (
              <div key={tool.id} className="col-12 col-sm-6 col-lg-3">
                <Link
                  to={tool.path}
                  className="card h-100 text-decoration-none border border-slate-200 rounded-3 p-3 bg-white shadow-xs hover-shadow transition d-flex flex-column justify-content-between"
                  style={{ transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)' }}
                >
                  <div>
                    <div className="mb-2.5">
                      <div
                        className="rounded-3 d-flex align-items-center justify-content-center"
                        style={{
                          width: '38px',
                          height: '38px',
                          backgroundColor:
                            tool.category === 'ocr'
                              ? '#eff6ff'
                              : tool.category === 'pdf'
                                ? '#fef2f2'
                                : tool.category === 'tax'
                                  ? '#ecfdf5'
                                  : '#f5f3ff',
                          color:
                            tool.category === 'ocr'
                              ? '#2563eb'
                              : tool.category === 'pdf'
                                ? '#dc2626'
                                : tool.category === 'tax'
                                  ? '#059669'
                                  : '#6366f1',
                        }}
                      >
                        {tool.iconType === 'bs' && tool.iconName && (
                          <i className={`bi ${tool.iconName} fs-5`}></i>
                        )}
                        {tool.iconType === 'lucide' && tool.IconComponent && (
                          <tool.IconComponent size={20} />
                        )}
                      </div>
                    </div>

                    <h3 className="h6 fw-bold text-slate-900 mb-1" style={{ fontSize: '0.94rem' }}>
                      {tool.title}
                    </h3>
                    <p className="text-slate-500 mb-0 small line-clamp-2" style={{ fontSize: '0.8rem', lineHeight: 1.45 }}>
                      {tool.desc}
                    </p>
                  </div>

                  <div className="d-flex align-items-center justify-content-between pt-3 mt-2 border-top border-slate-100 text-slate-600 small">
                    <span className="fw-semibold text-danger d-inline-flex align-items-center gap-1" style={{ fontSize: '0.8rem' }}>
                      Launch Tool <ChevronRight size={14} />
                    </span>
                    <span className="text-slate-400" style={{ fontSize: '0.72rem' }}>
                      {tool.categoryLabel.split(':')[0]}
                    </span>
                  </div>
                </Link>
              </div>
            ))}
          </div>

          {filteredTools.length === 0 && (
            <div className="text-center py-5 bg-white rounded-4 border border-slate-200 my-4 p-4">
              <i className="bi bi-search fs-1 text-slate-400 mb-3 d-block"></i>
              <h3 className="h5 fw-bold text-slate-800">No matching tools found</h3>
              <p className="text-slate-500 small mb-3">Try searching for "Aadhaar", "Merge", "Tax", "Loan", or "JWT".</p>
              <button onClick={() => { setSearchQuery(''); setActiveCategory('all'); }} className="btn btn-sm btn-outline-danger rounded-pill px-3">
                Reset Search Filters
              </button>
            </div>
          )}

          {/* View More Link if Results Exceed 16 */}
          {filteredTools.length > 16 && (
            <div className="text-center mt-4">
              <Link to="/pdf-tools" className="btn btn-outline-secondary rounded-pill px-4 py-2 small fw-semibold">
                Explore Full PDF & Tools Catalog ({filteredTools.length - 16} more)
              </Link>
            </div>
          )}
        </div>
      </section>



      {/* ── DEVELOPER API INTEGRATION SECTION (Admin Only) ── */}
      {currentUser?.role === 'ROLE_ADMIN' && (
        <section className="py-5 px-3 px-md-4">
          <div className="container-xl">
            <div className="bg-white rounded-4 p-4 p-md-5 shadow-sm border border-slate-200">
              <div className="row align-items-center g-4">
                <div className="col-12 col-lg-6">
                  <div className="d-inline-flex align-items-center gap-2 bg-slate-100 border border-slate-200 px-3 py-1 rounded-pill small mb-3 text-slate-700">
                    <Code2 size={15} className="text-danger" />
                    <span>Developer-First Architecture</span>
                  </div>
                  <h2 className="h3 fw-bold text-slate-900 mb-3">Integrate Kuwy OCR into your Application in 2 Minutes</h2>
                  <p className="text-slate-600 mb-4" style={{ lineHeight: 1.6 }}>
                    Every feature on this portal is backed by secure, documented REST endpoints. Connect your backend services, mobile apps, or enterprise pipelines with tokenized Bearer authentication.
                  </p>
                  <div className="d-flex flex-wrap gap-2.5">
                    <Link to="/api-docs" className="btn btn-danger rounded-pill px-4 py-2.5 fw-semibold d-inline-flex align-items-center gap-2 text-decoration-none shadow-xs">
                      <FileText size={16} />
                      <span>View Interactive API Docs</span>
                    </Link>
                    <a
                      href="http://localhost:8085/swagger-ui.html"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline-secondary rounded-pill px-4 py-2.5 fw-semibold d-inline-flex align-items-center gap-2 text-decoration-none"
                    >
                      <span>Swagger UI</span>
                      <ExternalLink size={15} />
                    </a>
                  </div>
                </div>

                {/* cURL Code Window */}
                <div className="col-12 col-lg-6">
                  <div className="rounded-3 bg-slate-900 text-white border border-slate-800 p-3 p-md-4 font-monospace shadow-sm">
                    <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom border-slate-800">
                      <div className="d-flex align-items-center gap-1.5">
                        <span className="rounded-circle d-inline-block bg-danger" style={{ width: 10, height: 10 }}></span>
                        <span className="rounded-circle d-inline-block bg-warning" style={{ width: 10, height: 10 }}></span>
                        <span className="rounded-circle d-inline-block bg-success" style={{ width: 10, height: 10 }}></span>
                        <span className="text-slate-400 ms-2 small" style={{ fontSize: '0.72rem' }}>bash — cURL Upload</span>
                      </div>
                      <button
                        onClick={copyCurl}
                        className="btn btn-xs btn-outline-secondary text-slate-300 py-1 px-2.5 rounded-pill small d-inline-flex align-items-center gap-1"
                        style={{ fontSize: '0.75rem' }}
                      >
                        {copiedCurl ? <Check size={14} className="text-success" /> : <Copy size={14} />}
                        <span>{copiedCurl ? 'Copied!' : 'Copy'}</span>
                      </button>
                    </div>
                    <pre className="text-slate-300 small mb-0 overflow-x-auto" style={{ fontSize: '0.78rem', lineHeight: 1.55 }}>
                      {`curl -X POST "http://localhost:8085/api/documents" \\
  -H "Authorization: Bearer <JWT_TOKEN>" \\
  -H "X-Client-Source: API" \\
  -F "file=@aadhar_sample.pdf" \\
  -F "documentType=AADHAR_CARD" \\
  -F "language=eng"`}
                    </pre>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ── PORTAL FOOTER ── */}
      <footer className="mt-4 pt-5 pb-4 px-3 px-md-4 bg-white border-top border-slate-200">
        <div className="container-xl">
          <div className="row g-4 justify-content-between mb-5">
            <div className="col-12 col-md-4">
              <div className="d-flex align-items-center gap-2 mb-3">
                <div
                  className="d-flex align-items-center justify-content-center text-white"
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    background: 'linear-gradient(135deg, #e5322d 0%, #b91c1c 100%)',
                    fontSize: '1rem',
                  }}
                >
                  <i className="bi bi-stack"></i>
                </div>
                <span className="fw-bold fs-5 text-dark">
                  Kuwy<span className="text-danger ms-1">Tools</span>
                </span>
              </div>
              <p className="text-slate-500 small mb-3" style={{ lineHeight: 1.6 }}>
                High-performance intelligent document ingestion, 25+ PDF operational utilities, statutory financial calculators, and developer toolkits.
              </p>
              <div className="d-flex align-items-center gap-2 small text-slate-500">
                <span className="d-inline-block rounded-circle bg-success" style={{ width: 8, height: 8 }}></span>
                <span>All local services operational</span>
              </div>
            </div>

            <div className="col-6 col-md-2">
              <h4 className="fw-bold text-slate-900 small mb-3 text-uppercase" style={{ letterSpacing: '0.04em' }}>
                Document OCR
              </h4>
              <ul className="list-unstyled small d-flex flex-column gap-2 text-slate-600 mb-0">
                <li><Link to="/ocr?type=AADHAR_CARD" className="text-decoration-none text-slate-600 hover-text-danger">Aadhaar Card</Link></li>
                <li><Link to="/ocr?type=PAN_CARD" className="text-decoration-none text-slate-600 hover-text-danger">PAN Card</Link></li>
                <li><Link to="/ocr?type=RC_COPY" className="text-decoration-none text-slate-600 hover-text-danger">RC Book</Link></li>
                <li><Link to="/ocr?type=VOTER_ID" className="text-decoration-none text-slate-600 hover-text-danger">Voter ID</Link></li>
                {currentUser?.role === 'ROLE_ADMIN' && (
                  <li><Link to="/documents" className="text-decoration-none text-slate-600 hover-text-danger">Document Repository</Link></li>
                )}
              </ul>
            </div>

            <div className="col-6 col-md-2">
              <h4 className="fw-bold text-slate-900 small mb-3 text-uppercase" style={{ letterSpacing: '0.04em' }}>
                PDF Operations
              </h4>
              <ul className="list-unstyled small d-flex flex-column gap-2 text-slate-600 mb-0">
                <li><Link to="/pdf-tools/merge" className="text-decoration-none text-slate-600 hover-text-danger">Merge PDF</Link></li>
                <li><Link to="/pdf-tools/split" className="text-decoration-none text-slate-600 hover-text-danger">Split PDF</Link></li>
                <li><Link to="/pdf-tools/compress" className="text-decoration-none text-slate-600 hover-text-danger">Compress PDF</Link></li>
                <li><Link to="/pdf-tools/word-to-pdf" className="text-decoration-none text-slate-600 hover-text-danger">Word to PDF</Link></li>
                <li><Link to="/pdf-tools" className="text-decoration-none text-slate-600 hover-text-danger">All 25+ Tools</Link></li>
              </ul>
            </div>

            <div className="col-6 col-md-2">
              <h4 className="fw-bold text-slate-900 small mb-3 text-uppercase" style={{ letterSpacing: '0.04em' }}>
                Business & Dev
              </h4>
              <ul className="list-unstyled small d-flex flex-column gap-2 text-slate-600 mb-0">
                <li><Link to="/tools/business-tax/tax-compare" className="text-decoration-none text-slate-600 hover-text-danger">Tax Compare</Link></li>
                <li><Link to="/tools/business-tax/gst-vat-calculator" className="text-decoration-none text-slate-600 hover-text-danger">GST Calculator</Link></li>
                <li><Link to="/tools/loans-emi/loan-calculator" className="text-decoration-none text-slate-600 hover-text-danger">Loan EMI</Link></li>
                <li><Link to="/tools/dev-toolkit/dev-jwt-decoder" className="text-decoration-none text-slate-600 hover-text-danger">JWT Decoder</Link></li>
                <li><Link to="/tools/dev-toolkit/dev-json-formatter" className="text-decoration-none text-slate-600 hover-text-danger">JSON Formatter</Link></li>
              </ul>
            </div>

            <div className="col-6 col-md-2">
              <h4 className="fw-bold text-slate-900 small mb-3 text-uppercase" style={{ letterSpacing: '0.04em' }}>
                {currentUser?.role === 'ROLE_ADMIN' ? 'Developers' : 'Account'}
              </h4>
              <ul className="list-unstyled small d-flex flex-column gap-2 text-slate-600 mb-0">
                {currentUser?.role === 'ROLE_ADMIN' && (
                  <>
                    <li><Link to="/api-docs" className="text-decoration-none text-slate-600 hover-text-danger">REST API Reference</Link></li>
                    <li><a href="http://localhost:8085/swagger-ui.html" target="_blank" rel="noreferrer" className="text-decoration-none text-slate-600 hover-text-danger">Swagger UI</a></li>
                  </>
                )}
                <li><Link to="/login" className="text-decoration-none text-slate-600 hover-text-danger">User Login</Link></li>
                <li><Link to="/signup" className="text-decoration-none text-slate-600 hover-text-danger">Create Account</Link></li>
              </ul>
            </div>
          </div>

          <div className="pt-4 border-top border-slate-200 d-flex flex-wrap justify-content-between align-items-center gap-2 text-slate-500 small">
            <div>
              © 2026 Kuwy Tools • Intelligent OCR & Document Processing Platform. All rights reserved.
            </div>
            <div className="d-flex align-items-center gap-3">
              <span>Privacy Compliant</span>
              <span>•</span>
              <span>In-Memory Processing</span>
              <span>•</span>
              <span>MySQL 8.4 Backed</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
