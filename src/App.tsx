import React, { useState, useEffect, useRef } from 'react';
import { signup, verifyOtp, login, resendOtp } from './api/auth';
import { fetchProfile } from './api/user';
import type { User } from './types/api';
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, getStoredToken, setStoredToken, removeStoredToken } from './api/client';

// Inline SVGs for Neo-Brutalist minimalist style
const EyeIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/>
    <circle cx="12" cy="12" r="3"/>
  </svg>
);

const EyeOffIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
    <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/>
    <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/>
    <path d="M6.61 6.61A13.52 13.52 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/>
    <line x1="2" y1="2" x2="22" y2="22"/>
  </svg>
);

type ViewMode = 'signup' | 'otp' | 'login' | 'dashboard';

export default function App() {
  const [view, setView] = useState<ViewMode>('login');
  const [alert, setAlert] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  
  const [showPassword, setShowPassword] = useState(false);
  
  // Form values
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(Array(6).fill(''));
  
  // Loading status
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  // References for OTP inputs to handle auto-focus
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Alert dismiss timer
  useEffect(() => {
    if (alert) {
      const timer = setTimeout(() => setAlert(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [alert]);

  // Session verification on mount & logout event listener
  useEffect(() => {
    checkSession();

    const handleLogoutEvent = () => {
      logout();
      triggerAlert('Session expired. Please login again.', 'error');
    };

    window.addEventListener('auth-logout', handleLogoutEvent);
    return () => {
      window.removeEventListener('auth-logout', handleLogoutEvent);
    };
  }, []);

  // Reset password visibility on view change
  useEffect(() => {
    setShowPassword(false);
  }, [view]);

  const triggerAlert = (message: string, type: 'success' | 'error' = 'success') => {
    setAlert({ message, type });
  };

  const checkSession = async () => {
    const token = getStoredToken(ACCESS_TOKEN_KEY);
    if (token) {
      try {
        await loadProfile();
      } catch (err) {
        setView('login');
      }
    } else {
      setView('login');
    }
  };

  const loadProfile = async () => {
    try {
      const data = await fetchProfile();
      if (data && data.success) {
        setUser(data.user);
        setView('dashboard');
      }
    } catch (err: any) {
      console.error('Fetch profile failed', err);
      throw err;
    }
  };

  const logout = () => {
    removeStoredToken(ACCESS_TOKEN_KEY);
    removeStoredToken(REFRESH_TOKEN_KEY);
    setUser(null);
    setView('login');
  };

  // Sign Up Handler
  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;

    setLoading(true);
    try {
      const data = await signup({ email, password });
      triggerAlert(data.message || 'OTP verification sent to your email.');
      setView('otp');
      setPassword(''); // clear password
    } catch (err: any) {
      triggerAlert(err.message || 'Signup failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  // OTP Verification Handler
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const otpCode = otpDigits.join('');
    if (otpCode.length !== 6) {
      triggerAlert('Please complete all 6 OTP digits', 'error');
      return;
    }

    setLoading(true);
    try {
      const data = await verifyOtp({ email, otp: otpCode });

      setStoredToken(ACCESS_TOKEN_KEY, data.accessToken);
      setStoredToken(REFRESH_TOKEN_KEY, data.refreshToken);
      triggerAlert('Verification successful! Welcome onboard.');
      
      setUser({
        _id: data.user.id,
        email: data.user.email,
        isVerified: data.user.isVerified,
      });
      setView('dashboard');
      setOtpDigits(Array(6).fill('')); // clear OTP
    } catch (err: any) {
      triggerAlert(err.message || 'OTP verification failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Login Handler
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;

    setLoading(true);
    try {
      const data = await login({ email, password });

      setStoredToken(ACCESS_TOKEN_KEY, data.accessToken);
      setStoredToken(REFRESH_TOKEN_KEY, data.refreshToken);
      triggerAlert('Logged in successfully!');
      
      await loadProfile();
      setPassword(''); // clear password
    } catch (err: any) {
      triggerAlert(err.message || 'Login failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!email) {
      triggerAlert('Email address is missing', 'error');
      return;
    }

    try {
      const data = await resendOtp(email);
      triggerAlert(data.message || 'Verification OTP code resent.');
    } catch (err: any) {
      triggerAlert(err.message || 'Failed to resend OTP', 'error');
    }
  };

  // OTP Digits input handler
  const handleOtpDigitChange = (index: number, val: string) => {
    if (val.length > 1) {
      // Handle paste
      const pastedDigits = val.slice(0, 6).split('');
      const newDigits = [...otpDigits];
      pastedDigits.forEach((char, idx) => {
        if (index + idx < 6) {
          newDigits[index + idx] = char;
        }
      });
      setOtpDigits(newDigits);
      const focusIndex = Math.min(index + pastedDigits.length, 5);
      otpRefs.current[focusIndex]?.focus();
      return;
    }

    const newDigits = [...otpDigits];
    newDigits[index] = val;
    setOtpDigits(newDigits);

    if (val && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  return (
    <div className="app-container">
      <div className="background-decor">
        <div className="circle circle-1"></div>
        <div className="circle circle-2"></div>
      </div>

      {/* Header Config removed for clean minimalist layout */}

      {/* Alerts */}
      {alert && (
        <div className={`alert-banner ${alert.type}`}>
          {alert.message}
        </div>
      )}

      <main className="card-container">
        {/* Signup Card */}
        {view === 'signup' && (
          <section className="auth-card">
            <h2>Create Account</h2>
            <p className="subtitle">Join us to experience secure authentication</p>
            
            <form onSubmit={handleSignUp} className="auth-form">
              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  required
                />
              </div>
              <div className="form-group">
                <label>Password</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    style={{ flex: 1 }}
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '0 16px', border: '3px solid #000' }}
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                </div>
              </div>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                <span className="btn-text">Sign Up</span>
                {loading && <span className="spinner"></span>}
              </button>
            </form>
            <div className="card-footer">
              <p>Already have an account? <a onClick={() => setView('login')}>Log In</a></p>
            </div>
          </section>
        )}

        {/* OTP Card */}
        {view === 'otp' && (
          <section className="auth-card">
            <h2>Verify Your Email</h2>
            <p className="subtitle">We've sent a 6-digit OTP code to <strong>{email}</strong></p>
            
            <form onSubmit={handleVerifyOtp} className="auth-form">
              <div className="otp-input-container">
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    type="text"
                    ref={(el) => { otpRefs.current[idx] = el; }}
                    className="otp-digit"
                    maxLength={1}
                    value={digit}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                    inputMode="numeric"
                    pattern="[0-9]"
                    required
                  />
                ))}
              </div>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                <span className="btn-text">Verify Code</span>
                {loading && <span className="spinner"></span>}
              </button>
            </form>
            <div className="card-footer">
              <p>Didn't receive the code? <a onClick={handleResendOtp}>Resend OTP</a></p>
              <p className="back-link"><a onClick={() => setView('signup')}>← Back to Signup</a></p>
            </div>
          </section>
        )}

        {/* Login Card */}
        {view === 'login' && (
          <section className="auth-card">
            <h2>Welcome Back</h2>
            <p className="subtitle">Sign in to access your secure profile</p>
            
            <form onSubmit={handleLogin} className="auth-form">
              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  required
                />
              </div>
              <div className="form-group">
                <label>Password</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    style={{ flex: 1 }}
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '0 16px', border: '3px solid #000' }}
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                </div>
              </div>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                <span className="btn-text">Log In</span>
                {loading && <span className="spinner"></span>}
              </button>
            </form>
            <div className="card-footer">
              <p>Don't have an account? <a onClick={() => setView('signup')}>Sign Up</a></p>
              <p>
                <a onClick={() => {
                  if (!email) {
                    triggerAlert('Enter your email in the Login box first.', 'error');
                    return;
                  }
                  setView('otp');
                  triggerAlert('Ready to verify ' + email);
                }}>
                  Account unverified? Verify here
                </a>
              </p>
            </div>
          </section>
        )}

        {/* Dashboard Card */}
        {view === 'dashboard' && user && (
          <section className="auth-card">
            <div className="dashboard-header">
              <div className="user-avatar">👤</div>
              <h2>User Dashboard</h2>
              <span className="badge">Protected Session</span>
            </div>
            <div className="dashboard-info">
              <div className="info-row">
                <span className="info-label">User ID:</span>
                <span className="info-value">{user._id}</span>
              </div>
              <div className="info-row">
                <span className="info-label">Email:</span>
                <span className="info-value">{user.email}</span>
              </div>
              <div className="info-row">
                <span className="info-label">Status:</span>
                <span className="info-value status-verified">Verified</span>
              </div>
            </div>
            <div className="dashboard-actions">
              <button className="btn btn-secondary" onClick={loadProfile}>Refresh Profile</button>
              <button className="btn btn-danger" onClick={logout}>Log Out</button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
