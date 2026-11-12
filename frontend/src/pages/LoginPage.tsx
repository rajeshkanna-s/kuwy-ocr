import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { api, getStoredToken } from '../services/api';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const queryParams = new URLSearchParams(location.search);
  const redirectTarget = queryParams.get('redirect') || '/pdf-tools';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // If already logged in, bounce to destination
  useEffect(() => {
    if (getStoredToken()) {
      navigate(redirectTarget, { replace: true });
    }
  }, [navigate, redirectTarget]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both email and password.');
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);
      await api.login({ email: email.trim(), password });
      navigate(redirectTarget, { replace: true });
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Invalid email or password. Please try again.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (role: 'user' | 'admin') => {
    if (role === 'user') {
      setEmail('demo@kuwy.com');
      setPassword('Password@123');
    } else {
      setEmail('admin@kuwy.com');
      setPassword('Password@123');
    }
    setErrorMsg(null);
  };

  return (
    <div className="container py-5 my-md-4">
      <div className="row justify-content-center">
        <div className="col-12 col-md-8 col-lg-5">
          <div className="card shadow-lg border-0 rounded-4 overflow-hidden">
            {/* Header Banner */}
            <div className="bg-danger text-white p-4 text-center">
              <div className="d-flex align-items-center justify-content-center mb-2">
                <span className="fs-2 fw-bold text-white">Kuwy</span>
                <span className="fs-2 text-warning mx-1">❤</span>
                <span className="fs-2 fw-bold text-white">Tools</span>
              </div>
              <h5 className="mb-1 text-white fw-semibold">Sign in to your account</h5>
              <p className="text-white-50 small mb-0">
                Secure access to OCR Document Processing and 25+ PDF Tools
              </p>
            </div>

            <div className="card-body p-4 p-md-5">
              {errorMsg && (
                <div className="alert alert-danger d-flex align-items-center small py-2 px-3 mb-4 rounded-3" role="alert">
                  <i className="bi bi-exclamation-triangle-fill me-2 fs-6"></i>
                  <div>{errorMsg}</div>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate>
                <div className="mb-3">
                  <label className="form-label small fw-bold text-dark mb-1">
                    Work Email <span className="text-danger">*</span>
                  </label>
                  <div className="input-group">
                    <span className="input-group-text bg-light border-end-0 text-muted">
                      <i className="bi bi-envelope"></i>
                    </span>
                    <input
                      type="email"
                      className="form-control bg-light border-start-0"
                      placeholder="name@company.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoFocus
                    />
                  </div>
                </div>

                <div className="mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <label className="form-label small fw-bold text-dark mb-0">
                      Password <span className="text-danger">*</span>
                    </label>
                  </div>
                  <div className="input-group">
                    <span className="input-group-text bg-light border-end-0 text-muted">
                      <i className="bi bi-lock"></i>
                    </span>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="form-control bg-light border-start-0 border-end-0"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="btn btn-light border border-start-0 text-muted"
                      onClick={() => setShowPassword(!showPassword)}
                      tabIndex={-1}
                    >
                      <i className={`bi bi-eye${showPassword ? '-slash' : ''}`}></i>
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn btn-danger w-100 py-2 fw-bold shadow-sm rounded-3 mt-3 d-flex align-items-center justify-content-center gap-2"
                >
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm" role="status"></span>
                      <span>Signing In...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <i className="bi bi-arrow-right"></i>
                    </>
                  )}
                </button>
              </form>

              {/* Demo Credentials Box */}
              <div className="mt-4 p-3 bg-light rounded-3 border">
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.72rem' }}>
                    Quick Test Credentials
                  </span>
                  <span className="badge bg-success-subtle text-success border border-success-subtle" style={{ fontSize: '0.65rem' }}>
                    Instant Fill
                  </span>
                </div>
                <div className="d-grid gap-2 d-sm-flex">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary flex-fill small"
                    onClick={() => fillDemo('user')}
                  >
                    <i className="bi bi-person me-1"></i>
                    Demo User
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary flex-fill small"
                    onClick={() => fillDemo('admin')}
                  >
                    <i className="bi bi-shield-check me-1"></i>
                    Admin User
                  </button>
                </div>
                <div className="text-muted mt-2" style={{ fontSize: '0.72rem' }}>
                  Default password: <code>Password@123</code>
                </div>
              </div>

              {/* Footer Links */}
              <div className="text-center mt-4 pt-2 border-top">
                <p className="text-muted small mb-1">
                  Don't have an account yet?{' '}
                  <Link to="/signup" className="text-danger fw-bold text-decoration-none">
                    Create account
                  </Link>
                </p>
                <div className="mt-2">
                  <Link to="/api-docs" className="text-muted small text-decoration-none">
                    <i className="bi bi-code-slash me-1"></i>
                    View API Documentation &amp; cURL guide
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;

