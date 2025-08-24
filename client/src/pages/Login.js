import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import AuthHeader from '../components/Layout/AuthHeader';
import Footer from '../components/Layout/Footer';
import './Login.css';

const Login = () => {
  const navigate = useNavigate();
  const { sendLoginOTP, verifyLoginOTP } = useAuth();
  
  const [step, setStep] = useState('email'); // 'email' or 'otp'
  const [email, setEmail] = useState('');
  const [otp, setOTP] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [otpExpires, setOTPExpires] = useState(null);
  const [countdown, setCountdown] = useState(0);

  // Countdown timer for OTP expiration
  React.useEffect(() => {
    let timer;
    if (countdown > 0) {
      timer = setInterval(() => {
        setCountdown(prev => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [countdown]);

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const result = await sendLoginOTP(email);
      
      if (result.success) {
        setStep('otp');
        setOTPExpires(new Date(result.data.otpExpires));
        setCountdown(600); // 10 minutes
      } else {
        setError(result.error || 'Failed to send verification code');
      }
    } catch (error) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleOTPSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const result = await verifyLoginOTP(email, otp);
      
      if (result.success) {
        // Redirect based on user role
        if (result.user.role === 'admin') {
          navigate('/admin');
        } else {
          navigate('/');
        }
      } else {
        setError(result.error || 'Invalid verification code');
      }
    } catch (error) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    setLoading(true);
    setError('');

    try {
      const result = await sendLoginOTP(email);
      
      if (result.success) {
        setOTPExpires(new Date(result.data.otpExpires));
        setCountdown(600); // 10 minutes
        setOTP('');
      } else {
        setError(result.error || 'Failed to resend verification code');
      }
    } catch (error) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const goBack = () => {
    setStep('email');
    setOTP('');
    setError('');
    setCountdown(0);
  };

  return (
    <div className="login-page">
      <AuthHeader />

      <main className="login-main">
        <div className="login-container">
          <div className="login-card">
            <div className="login-header">
              <div className="login-icon">
                <i className="fas fa-shield-alt"></i>
              </div>
              <h1>Enter Your Details</h1>
              <p>Please provide your credentials to continue</p>
            </div>

            {step === 'email' ? (
              <form onSubmit={handleEmailSubmit} className="login-form">
                {error && (
                  <div className="error-message">
                    <i className="fas fa-exclamation-triangle"></i>
                    <span>{error}</span>
                  </div>
                )}

                <div className="form-group">
                  <label htmlFor="email" className="form-label">
                    <i className="fas fa-envelope"></i>
                    Email Address
                  </label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError('');
                    }}
                    className="form-control"
                    placeholder="Enter your @mcsholding.com email"
                    required
                    disabled={loading}
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary login-btn"
                  disabled={loading || !email}
                >
                  {loading ? (
                    <>
                      <div className="loading-spinner"></div>
                      Sending Code...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-paper-plane"></i>
                      Send Verification Code
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleOTPSubmit} className="login-form">
                {error && (
                  <div className="error-message">
                    <i className="fas fa-exclamation-triangle"></i>
                    <span>{error}</span>
                  </div>
                )}

                <div className="otp-info">
                  <p>We sent a verification code to:</p>
                  <strong>{email}</strong>
                  <button
                    type="button"
                    className="link-button"
                    onClick={goBack}
                    disabled={loading}
                  >
                    Change email
                  </button>
                </div>

                <div className="form-group">
                  <label htmlFor="otp" className="form-label">
                    <i className="fas fa-key"></i>
                    Verification Code
                  </label>
                  <input
                    type="text"
                    id="otp"
                    name="otp"
                    value={otp}
                    onChange={(e) => {
                      setOTP(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setError('');
                    }}
                    className="form-control otp-input"
                    placeholder="Enter 6-digit code"
                    maxLength={6}
                    required
                    disabled={loading}
                  />
                </div>

                {countdown > 0 && (
                  <div className="countdown">
                    <i className="fas fa-clock"></i>
                    Code expires in {formatTime(countdown)}
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn-primary login-btn"
                  disabled={loading || otp.length !== 6}
                >
                  {loading ? (
                    <>
                      <div className="loading-spinner"></div>
                      Verifying...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-sign-in-alt"></i>
                      Sign In
                    </>
                  )}
                </button>

                <button
                  type="button"
                  className="btn btn-secondary resend-btn"
                  onClick={handleResendOTP}
                  disabled={loading || countdown > 540} // Allow resend after 1 minute
                >
                  <i className="fas fa-redo"></i>
                  Resend Code
                </button>
              </form>
            )}

            <div className="login-footer">
              <div className="signup-link">
                <p>Don't have an account?</p>
                <Link to="/signup" className="link-primary">
                  <i className="fas fa-user-plus"></i>
                  Sign Up
                </Link>
              </div>
              
              <div className="admin-link">
                <Link to="/admin-login" className="link-secondary">
                  <i className="fas fa-cog"></i>
                  Admin Login
                </Link>
              </div>

              <div className="back-link">
                <Link to="/" className="link-secondary">
                  <i className="fas fa-arrow-left"></i>
                  Back to Home
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Login;
