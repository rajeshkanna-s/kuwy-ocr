import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { api, getStoredToken } from '../services/api';
import { sanitizeRedirectPath, isValidKuwyInEmail, KUWY_IN_EMAIL_ERROR } from '../utils/security';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const queryParams = new URLSearchParams(location.search);
  const redirectTarget = sanitizeRedirectPath(queryParams.get('redirect'), '/pdf-tools');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Forgot / Reset Password Flow
  const [forgotMode, setForgotMode] = useState<'none' | 'request' | 'verify'>('none');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [devResetPreview, setDevResetPreview] = useState<string | null>(null);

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
    if (!isValidKuwyInEmail(email)) {
      setErrorMsg(KUWY_IN_EMAIL_ERROR);
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);
      await api.login({ email: email.trim().toLowerCase(), password });
      navigate(redirectTarget, { replace: true });
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Invalid email or password. Please try again.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleRequestResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidKuwyInEmail(email)) {
      setErrorMsg(KUWY_IN_EMAIL_ERROR);
      return;
    }
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await api.forgotPassword(email.trim().toLowerCase());
      setSuccessMsg(res.message);
      if (res.devResetCodePreview) {
        setDevResetPreview(res.devResetCodePreview);
        setResetCode(res.devResetCodePreview);
      }
      setForgotMode('verify');
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Could not request password reset code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetCode.trim() || newPassword.length < 6 || newPassword !== confirmNewPassword) {
      setErrorMsg('Please enter the 6-digit reset code and matching passwords (min 6 chars).');
      return;
    }
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await api.resetPassword({
        email: email.trim().toLowerCase(),
        code: resetCode.trim(),
        newPassword,
        confirmPassword: confirmNewPassword
      });
      setSuccessMsg(res.message);
      setForgotMode('none');
      setPassword('');
      setDevResetPreview(null);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container py-5 my-md-4">
      <div className="row justify-content-center">
        <div className="col-12 col-md-8 col-lg-5">
          <div className="card shadow-lg border-0 rounded-4 overflow-hidden">
            {/* Header Banner */}
            <div className="bg-danger text-white p-4 text-center">
              <div className="d-flex align-items-center justify-content-center mb-2">
                <span className="fs-2 fw-bold text-white">Kuwy Tools</span>
              </div>
              <h5 className="mb-1 text-white fw-semibold">Sign in to your account</h5>
              <p className="text-white-50 small mb-0">
                Secure access to OCR Document Processing and 25+ PDF Tools
              </p>
            </div>

            <div className="card-body p-4 p-md-5">
              {errorMsg && (
                <div className="alert alert-danger d-flex align-items-center small py-2 px-3 mb-3 rounded-3" role="alert">
                  <i className="bi bi-exclamation-triangle-fill me-2 fs-6"></i>
                  <div>{errorMsg}</div>
                </div>
              )}

              {successMsg && (
                <div className="alert alert-success d-flex align-items-center small py-2 px-3 mb-3 rounded-3" role="alert">
                  <i className="bi bi-check-circle-fill me-2 fs-6"></i>
                  <div>{successMsg}</div>
                </div>
              )}

              {forgotMode === 'none' ? (
                <form onSubmit={handleSubmit} noValidate>
                  <div className="mb-3">
                    <label className="form-label small fw-bold text-dark mb-1">
                      Email ID <span className="text-danger">*</span>
                    </label>
                    <div className="input-group">
                      <span className="input-group-text bg-light border-end-0 text-muted">
                        <i className="bi bi-envelope"></i>
                      </span>
                      <input
                        type="email"
                        className="form-control bg-light border-start-0"
                        placeholder="Enter your email ID"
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
                      <button
                        type="button"
                        className="btn btn-link btn-sm p-0 text-danger text-decoration-none fw-semibold"
                        style={{ fontSize: '0.76rem' }}
                        onClick={() => {
                          setErrorMsg(null);
                          setSuccessMsg(null);
                          setForgotMode('request');
                        }}
                      >
                        Forgot Password?
                      </button>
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
              ) : forgotMode === 'request' ? (
                <form onSubmit={handleRequestResetCode} noValidate>
                  <h6 className="fw-bold text-dark mb-1">Reset Your Password</h6>
                  <p className="text-muted small mb-3">
                    Enter your registered email ID to receive a 6-digit password reset OTP.
                  </p>
                  <div className="mb-3">
                    <label className="form-label small fw-bold text-dark mb-1">
                      Email ID <span className="text-danger">*</span>
                    </label>
                    <input
                      type="email"
                      className="form-control bg-light"
                      placeholder="Enter your email ID"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      className="btn btn-outline-secondary w-50 rounded-3 fw-semibold"
                      onClick={() => setForgotMode('none')}
                    >
                      Back
                    </button>
                    <button type="submit" disabled={loading} className="btn btn-danger w-50 rounded-3 fw-bold">
                      {loading ? 'Sending...' : 'Send 6-Digit OTP'}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleResetPasswordSubmit} noValidate>
                  <h6 className="fw-bold text-dark mb-1">Verify OTP &amp; Set New Password</h6>
                  {devResetPreview && (
                    <div className="alert alert-warning py-1.5 px-2.5 small mb-3">
                      <i className="bi bi-envelope-paper me-1"></i>
                      Dev Outbox OTP for <strong>{email}</strong>: <code className="fw-bold">{devResetPreview}</code>
                    </div>
                  )}
                  <div className="mb-2.5">
                    <label className="form-label small fw-bold text-dark mb-1">6-Digit Reset OTP Code</label>
                    <input
                      type="text"
                      className="form-control bg-light font-monospace fw-bold text-center"
                      maxLength={6}
                      placeholder="123456"
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      required
                    />
                  </div>
                  <div className="mb-2.5">
                    <label className="form-label small fw-bold text-dark mb-1">New Password (min 6 chars)</label>
                    <input
                      type="password"
                      className="form-control bg-light"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold text-dark mb-1">Confirm New Password</label>
                    <input
                      type="password"
                      className="form-control bg-light"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      required
                    />
                  </div>
                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      className="btn btn-outline-secondary w-50 rounded-3 fw-semibold"
                      onClick={() => setForgotMode('none')}
                    >
                      Cancel
                    </button>
                    <button type="submit" disabled={loading} className="btn btn-danger w-50 rounded-3 fw-bold">
                      {loading ? 'Resetting...' : 'Reset Password'}
                    </button>
                  </div>
                </form>
              )}

              {/* Footer Links */}
              <div className="text-center mt-4 pt-3 border-top">
                <p className="text-muted small mb-0">
                  Don't have an account yet?{' '}
                  <Link to="/signup" className="text-danger fw-bold text-decoration-none">
                    Create account
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;

