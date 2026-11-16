import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../services/api';
import { isValidKuwyInEmail, KUWY_IN_EMAIL_ERROR } from '../utils/security';

export const SignUpPage: React.FC = () => {
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Email OTP Verification Step
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [devOtpPreview, setDevOtpPreview] = useState<string | null>(null);
  const [otpMessage, setOtpMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      setErrorMsg('Full Name is required.');
      return;
    }
    if (!email.trim()) {
      setErrorMsg('Email address is required.');
      return;
    }
    if (!isValidKuwyInEmail(email)) {
      setErrorMsg(KUWY_IN_EMAIL_ERROR);
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please verify both fields.');
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await api.signup({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        mobile: mobile.trim() || undefined,
        password,
        confirmPassword
      });
      if (res.user?.devOtpPreview) {
        setDevOtpPreview(res.user.devOtpPreview);
        setOtpCode(res.user.devOtpPreview);
      }
      setOtpStep(true);
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Registration failed. Please try again.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpCode.trim() || otpCode.trim().length < 6) {
      setErrorMsg('Please enter the 6-digit OTP code.');
      return;
    }
    try {
      setLoading(true);
      setErrorMsg(null);
      await api.verifyOtp(email.trim().toLowerCase(), otpCode.trim());
      navigate('/pdf-tools', { replace: true });
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Invalid or expired OTP code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await api.resendOtp(email.trim().toLowerCase());
      setOtpMessage(res.message);
      if (res.devOtpPreview) {
        setDevOtpPreview(res.devOtpPreview);
        setOtpCode(res.devOtpPreview);
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Could not resend OTP.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container py-5 my-md-4">
      <div className="row justify-content-center">
        <div className="col-12 col-md-9 col-lg-6">
          <div className="card shadow-lg border-0 rounded-4 overflow-hidden">
            {/* Header Banner */}
            <div className="bg-danger text-white p-4 text-center">
              <div className="d-flex align-items-center justify-content-center mb-2">
                <span className="fs-2 fw-bold text-white">Kuwy Tools</span>
              </div>
              <h5 className="mb-1 text-white fw-semibold">Create your Kuwy Tools account</h5>
              <p className="text-white-50 small mb-0">
                Get free access to high-precision OCR processing &amp; full PDF utility suite
              </p>
            </div>

            <div className="card-body p-4 p-md-5">
              {errorMsg && (
                <div className="alert alert-danger d-flex align-items-center small py-2 px-3 mb-4 rounded-3" role="alert">
                  <i className="bi bi-exclamation-triangle-fill me-2 fs-6"></i>
                  <div>{errorMsg}</div>
                </div>
              )}

              {otpMessage && (
                <div className="alert alert-success d-flex align-items-center small py-2 px-3 mb-4 rounded-3" role="alert">
                  <i className="bi bi-check-circle-fill me-2 fs-6"></i>
                  <div>{otpMessage}</div>
                </div>
              )}

              {otpStep ? (
                <form onSubmit={handleVerifyOtp} noValidate>
                  <h6 className="fw-bold text-dark mb-1">Verify Your @kuwy.in Email Inbox</h6>
                  <p className="text-muted small mb-3">
                    Enter the 6-digit OTP dispatched to <strong>{email}</strong>.
                  </p>
                  {devOtpPreview && (
                    <div className="alert alert-warning py-2 px-3 small mb-3 rounded-3">
                      <i className="bi bi-envelope-paper-fill me-1.5"></i>
                      <strong>Local Outbox Preview (SMTP Pending):</strong> Your 6-digit verification OTP is{' '}
                      <code className="fw-bold fs-6 text-danger">{devOtpPreview}</code>
                    </div>
                  )}
                  <div className="mb-3">
                    <label className="form-label small fw-bold text-dark mb-1">6-Digit OTP Code</label>
                    <input
                      type="text"
                      maxLength={6}
                      className="form-control form-control-lg bg-light text-center font-monospace fw-bold"
                      placeholder="123456"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn btn-danger w-100 py-2 fw-bold shadow-sm rounded-3 mb-2"
                  >
                    {loading ? 'Verifying OTP...' : 'Verify Email & Continue'}
                  </button>
                  <div className="d-flex justify-content-between align-items-center mt-2">
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold text-primary"
                      onClick={handleResendOtp}
                      disabled={loading}
                    >
                      Resend 6-Digit OTP
                    </button>
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 text-decoration-none text-muted"
                      onClick={() => navigate('/pdf-tools', { replace: true })}
                    >
                      Verify Later &rarr;
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleSubmit} noValidate>
                <div className="mb-3">
                  <label className="form-label small fw-bold text-dark mb-1">
                    Full Name <span className="text-danger">*</span>
                  </label>
                  <div className="input-group">
                    <span className="input-group-text bg-light border-end-0 text-muted">
                      <i className="bi bi-person"></i>
                    </span>
                    <input
                      type="text"
                      className="form-control bg-light border-start-0"
                      placeholder="e.g. Alex Johnson"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                </div>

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
                    />
                  </div>
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-bold text-dark mb-1">
                    Mobile Number <span className="text-muted fw-normal">(Optional)</span>
                  </label>
                  <div className="input-group">
                    <span className="input-group-text bg-light border-end-0 text-muted">
                      <i className="bi bi-telephone"></i>
                    </span>
                    <input
                      type="tel"
                      className="form-control bg-light border-start-0"
                      placeholder="+91 9876543210"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                    />
                  </div>
                </div>

                <div className="row g-2 mb-3">
                  <div className="col-12 col-sm-6">
                    <label className="form-label small fw-bold text-dark mb-1">
                      Password <span className="text-danger">*</span>
                    </label>
                    <div className="input-group">
                      <span className="input-group-text bg-light border-end-0 text-muted">
                        <i className="bi bi-lock"></i>
                      </span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className="form-control bg-light border-start-0 border-end-0"
                        placeholder="Min 6 chars"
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

                  <div className="col-12 col-sm-6">
                    <label className="form-label small fw-bold text-dark mb-1">
                      Re-enter Password <span className="text-danger">*</span>
                    </label>
                    <div className="input-group">
                      <span className="input-group-text bg-light border-end-0 text-muted">
                        <i className="bi bi-shield-lock"></i>
                      </span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className="form-control bg-light border-start-0"
                        placeholder="Confirm password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                      />
                    </div>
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
                      <span>Creating Account...</span>
                    </>
                  ) : (
                    <>
                      <span>Complete Registration</span>
                      <i className="bi bi-check2-circle"></i>
                    </>
                  )}
                </button>
              </form>
              )}

              {/* Footer Links */}
              <div className="text-center mt-4 pt-3 border-top">
                <p className="text-muted small mb-0">
                  Already have an account?{' '}
                  <Link to="/login" className="text-danger fw-bold text-decoration-none">
                    Sign in here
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

export default SignUpPage;

