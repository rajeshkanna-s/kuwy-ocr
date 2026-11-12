import React, { useState } from 'react';
import { api, setStoredToken } from '../services/api';
import type { UserProfile } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'signup';
  onClose: () => void;
  onSuccess: (user: UserProfile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);

  // Sign In Form State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Sign Up Form State
  const [name, setName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleQuickDemoFill = () => {
    setLoginEmail('demo@kuwy.com');
    setLoginPassword('Password@123');
    setError(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await api.login({ email: loginEmail, password: loginPassword });
      setStoredToken(res.token, res.user);
      onSuccess(res.user);
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (signupPassword !== confirmPassword) {
      setError('Passwords do not match. Please re-enter.');
      return;
    }

    if (signupPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);

    try {
      const res = await api.signup({
        name,
        email: signupEmail,
        mobile: mobile.trim() || undefined,
        password: signupPassword,
        confirmPassword,
      });
      setStoredToken(res.token, res.user);
      onSuccess(res.user);
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="modal show d-block"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(3px)', zIndex: 1060 }}
      tabIndex={-1}
    >
      <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '440px' }}>
        <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px', overflow: 'hidden' }}>
          {/* Modal Header */}
          <div className="modal-header border-0 pb-0 pt-4 px-4 position-relative">
            <div className="w-100 text-center">
              <div className="kuwy-brand-text mb-1 d-flex justify-content-center align-items-center">
                <span className="text-dark">Kuwy</span>
                <span className="text-danger ms-1">Tools</span>
              </div>
              <p className="text-muted small mb-3">
                {mode === 'login' ? 'Sign in to access high-speed PDF & OCR tools' : 'Create your Kuwy account in seconds'}
              </p>

              {/* Mode Switcher Tabs */}
              <div className="d-flex p-1 bg-light rounded-pill border">
                <button
                  type="button"
                  className={`btn btn-sm flex-fill rounded-pill fw-bold ${mode === 'login' ? 'btn-white bg-white shadow-xs text-danger' : 'text-muted'}`}
                  style={{ fontSize: '0.84rem' }}
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className={`btn btn-sm flex-fill rounded-pill fw-bold ${mode === 'signup' ? 'btn-white bg-white shadow-xs text-danger' : 'text-muted'}`}
                  style={{ fontSize: '0.84rem' }}
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                >
                  Create Account
                </button>
              </div>
            </div>
            <button
              type="button"
              className="btn-close position-absolute top-0 end-0 m-3"
              onClick={onClose}
            ></button>
          </div>

          {/* Modal Body */}
          <div className="modal-body p-4">
            {error && (
              <div className="alert alert-danger py-2 px-3 small d-flex align-items-center gap-2 mb-3">
                <i className="bi bi-exclamation-triangle-fill"></i>
                <span>{error}</span>
              </div>
            )}

            {/* TAB 1: SIGN IN */}
            {mode === 'login' && (
              <form onSubmit={handleLogin}>
                <div className="mb-3">
                  <label className="form-label small fw-bold text-dark mb-1">Email ID</label>
                  <input
                    type="email"
                    required
                    className="form-control"
                    placeholder="name@example.com"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                  />
                </div>

                <div className="mb-3">
                  <div className="d-flex justify-content-between">
                    <label className="form-label small fw-bold text-dark mb-1">Password</label>
                  </div>
                  <input
                    type="password"
                    required
                    className="form-control"
                    placeholder="Enter your password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                  />
                </div>

                {/* Quick Demo Login Preset Button */}
                <div className="p-2 mb-3 rounded-3 bg-light border d-flex justify-content-between align-items-center">
                  <div className="small text-muted" style={{ fontSize: '0.75rem' }}>
                    <strong>Default Demo:</strong> demo@kuwy.com
                  </div>
                  <button
                    type="button"
                    className="btn btn-xs btn-outline-danger py-1 px-2 fw-bold"
                    style={{ fontSize: '0.72rem' }}
                    onClick={handleQuickDemoFill}
                  >
                    Fill Demo Credentials
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn btn-kuwy-primary w-100 py-2 fw-bold rounded-3 shadow-xs d-flex align-items-center justify-content-center gap-2"
                >
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm"></span>
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <span>Sign In</span>
                  )}
                </button>
              </form>
            )}

            {/* TAB 2: SIGN UP */}
            {mode === 'signup' && (
              <form onSubmit={handleSignup}>
                <div className="mb-2">
                  <label className="form-label small fw-bold text-dark mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    className="form-control form-control-sm"
                    placeholder="e.g. Rajesh Kannas"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div className="mb-2">
                  <label className="form-label small fw-bold text-dark mb-1">Email ID</label>
                  <input
                    type="email"
                    required
                    className="form-control form-control-sm"
                    placeholder="name@example.com"
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                  />
                </div>

                <div className="mb-2">
                  <label className="form-label small fw-bold text-dark mb-1">
                    Mobile Number <span className="text-muted fw-normal">(Optional)</span>
                  </label>
                  <input
                    type="tel"
                    className="form-control form-control-sm"
                    placeholder="+91 9876543210"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                  />
                </div>

                <div className="row g-2 mb-3">
                  <div className="col-6">
                    <label className="form-label small fw-bold text-dark mb-1">Password</label>
                    <input
                      type="password"
                      required
                      className="form-control form-control-sm"
                      placeholder="Min 6 chars"
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                    />
                  </div>
                  <div className="col-6">
                    <label className="form-label small fw-bold text-dark mb-1">Re-enter Password</label>
                    <input
                      type="password"
                      required
                      className="form-control form-control-sm"
                      placeholder="Re-type password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                  </div>
                </div>

                {/* Email OTP Deferred Note */}
                <div className="alert alert-info py-2 px-3 small mb-3" style={{ fontSize: '0.74rem' }}>
                  <i className="bi bi-info-circle-fill me-1"></i>
                  Email OTP verification is deferred for now. Your account will be activated immediately!
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn btn-kuwy-primary w-100 py-2 fw-bold rounded-3 shadow-xs d-flex align-items-center justify-content-center gap-2"
                >
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm"></span>
                      <span>Creating Account...</span>
                    </>
                  ) : (
                    <span>Create Free Account</span>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

