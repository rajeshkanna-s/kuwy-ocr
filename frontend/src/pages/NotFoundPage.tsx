import React from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import { isAdminUser } from '../services/api';

export const NotFoundPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <div className="container py-5 my-md-5">
      <div className="row justify-content-center">
        <div className="col-12 col-md-9 col-lg-7 text-center">
          {/* Visual 404 Badge */}
          <div className="d-inline-flex align-items-center justify-content-center mb-4 position-relative">
            <span
              className="fw-black text-danger-subtle font-monospace select-none"
              style={{ fontSize: '7.5rem', lineHeight: 1, letterSpacing: '-0.05em', fontWeight: 900 }}
            >
              404
            </span>
            <div
              className="position-absolute rounded-circle bg-danger text-white d-flex align-items-center justify-content-center shadow-lg"
              style={{ width: '64px', height: '64px', top: '50%', transform: 'translateY(-50%)' }}
            >
              <i className="bi bi-file-earmark-x fs-1"></i>
            </div>
          </div>

          <h2 className="fw-bold text-dark mb-2">Oops! Page Not Found</h2>
          <p className="text-muted fs-6 mb-3">
            The requested page does not exist or has been moved to another location.
          </p>

          {/* Current Path Callout */}
          <div className="d-inline-block bg-light border rounded-3 px-3 py-2 text-muted small mb-4 font-monospace">
            <i className="bi bi-link-45deg me-1 text-danger"></i>
            Attempted URL: <strong className="text-dark">{location.pathname}</strong>
          </div>

          {/* Action Buttons */}
          <div className="d-flex flex-wrap justify-content-center gap-3 mb-5">
            <button
              onClick={() => navigate(-1)}
              className="btn btn-outline-secondary px-4 py-2 rounded-3 d-inline-flex align-items-center gap-2 fw-semibold"
            >
              <i className="bi bi-arrow-left"></i>
              <span>Go Back</span>
            </button>

            <Link
              to="/pdf-tools"
              className="btn btn-danger px-4 py-2 rounded-3 d-inline-flex align-items-center gap-2 fw-bold shadow-sm"
            >
              <i className="bi bi-grid-fill"></i>
              <span>PDF Tools Hub</span>
            </Link>

            <Link
              to="/"
              className="btn btn-outline-primary px-4 py-2 rounded-3 d-inline-flex align-items-center gap-2 fw-semibold"
            >
              <i className="bi bi-file-earmark-person"></i>
              <span>Document OCR</span>
            </Link>

            {isAdminUser() && (
              <Link
                to="/api-docs"
                className="btn btn-light border px-4 py-2 rounded-3 d-inline-flex align-items-center gap-2 fw-semibold text-muted"
              >
                <i className="bi bi-code-slash"></i>
                <span>API Docs</span>
              </Link>
            )}
          </div>

          {/* Helpful Quick Links Card */}
          <div className="card border-0 bg-light rounded-4 p-4 text-start shadow-sm">
            <h6 className="fw-bold text-dark mb-3 d-flex align-items-center gap-2">
              <i className="bi bi-compass text-danger"></i>
              <span>Popular PDF Tools on Kuwy Tools</span>
            </h6>
            <div className="row g-2 small">
              <div className="col-12 col-sm-6 col-md-4">
                <Link to="/pdf-tools/word-to-pdf" className="text-decoration-none text-dark d-block p-2 rounded bg-white border-sm border">
                  <span className="fw-bold text-danger me-1">•</span> Word to PDF
                </Link>
              </div>
              <div className="col-12 col-sm-6 col-md-4">
                <Link to="/pdf-tools/merge" className="text-decoration-none text-dark d-block p-2 rounded bg-white border-sm border">
                  <span className="fw-bold text-danger me-1">•</span> Merge PDF
                </Link>
              </div>
              <div className="col-12 col-sm-6 col-md-4">
                <Link to="/pdf-tools/split" className="text-decoration-none text-dark d-block p-2 rounded bg-white border-sm border">
                  <span className="fw-bold text-danger me-1">•</span> Split PDF
                </Link>
              </div>
              <div className="col-12 col-sm-6 col-md-4">
                <Link to="/pdf-tools/compress" className="text-decoration-none text-dark d-block p-2 rounded bg-white border-sm border">
                  <span className="fw-bold text-danger me-1">•</span> Compress PDF
                </Link>
              </div>
              <div className="col-12 col-sm-6 col-md-4">
                <Link to="/pdf-tools/ocr" className="text-decoration-none text-dark d-block p-2 rounded bg-white border-sm border">
                  <span className="fw-bold text-danger me-1">•</span> OCR PDF
                </Link>
              </div>
              <div className="col-12 col-sm-6 col-md-4">
                <Link to="/pdf-tools/watermark" className="text-decoration-none text-dark d-block p-2 rounded bg-white border-sm border">
                  <span className="fw-bold text-danger me-1">•</span> Add Watermark
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotFoundPage;

