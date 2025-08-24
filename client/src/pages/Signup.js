import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import AuthHeader from '../components/Layout/AuthHeader';
import Footer from '../components/Layout/Footer';
import './Signup.css';

// Departments will be loaded from API

const Signup = () => {
  const navigate = useNavigate();
  const { sendSignupOTP, verifySignupOTP } = useAuth();
  
  const [step, setStep] = useState('form'); // 'form' or 'otp'
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    age: '',
    phone: '',
    department: '',
    position: ''
  });
  const [departments, setDepartments] = useState([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(true);
  const [otp, setOTP] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [otpExpires, setOTPExpires] = useState(null);
  const [countdown, setCountdown] = useState(0);

  // Load departments from API
  React.useEffect(() => {
    const loadDepartments = async () => {
      try {
        setDepartmentsLoading(true);
        const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
        const response = await fetch(`${apiUrl}/departments`);
        
        if (response.ok) {
          const data = await response.json();
          const depts = data.data?.departments || [];
          // Transform to names array for compatibility
          const departmentNames = depts.map(dept => dept.name);
          // Add 'Other' as fallback
          if (!departmentNames.includes('Other')) {
            departmentNames.push('Other');
          }
          setDepartments(departmentNames);
        } else {
          console.error('Failed to load departments, using fallback');
          // Fallback to basic departments
          setDepartments([
            'Human Resources', 'Information Technology', 'Finance', 
            'Marketing', 'Sales', 'Operations', 'Other'
          ]);
        }
      } catch (error) {
        console.error('Error loading departments:', error);
        // Fallback to basic departments
        setDepartments([
          'Human Resources', 'Information Technology', 'Finance', 
          'Marketing', 'Sales', 'Operations', 'Other'
        ]);
      } finally {
        setDepartmentsLoading(false);
      }
    };

    loadDepartments();
  }, []);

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

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    setError(''); // Clear error when user starts typing
  };

  const validateForm = () => {
    const { name, email, age, phone, department } = formData;
    
    if (!name.trim()) return 'Name is required';
    if (!email.trim()) return 'Email is required';
    if (!email.includes('@')) return 'Please enter a valid email';
    if (!email.endsWith('@mcsholding.com') && email !== 'omarhosny120@gmail.com') {
      return 'Only @mcsholding.com email addresses are allowed';
    }
    if (!age || age < 18 || age > 100) return 'Please enter a valid age (18-100)';
    if (!phone.trim()) return 'Phone number is required';
    if (!department) return 'Department is required';
    
    return null;
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Validate form
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);

    try {
      const result = await sendSignupOTP(formData);
      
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
      const verificationData = {
        email: formData.email,
        otp,
        ...formData
      };

      const result = await verifySignupOTP(verificationData);
      
      if (result.success) {
        // Account created successfully, redirect to home
        navigate('/', { 
          state: { 
            message: 'Welcome to MCS Holdings Portal! Your account has been created successfully.' 
          }
        });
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
      const result = await sendSignupOTP(formData);
      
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
    setStep('form');
    setOTP('');
    setError('');
    setCountdown(0);
  };

  return (
    <div className="signup-page">
      <AuthHeader />

      <main className="signup-main">
        <div className="signup-container">
          <div className="signup-card">
            <div className="signup-header">
              <div className="signup-icon">
                <i className="fas fa-user-plus"></i>
              </div>
              <h1>Join MCS Holdings</h1>
              <p>Create your account to access the company portal [[memory:6970306]]</p>
            </div>

            {step === 'form' ? (
              <form onSubmit={handleFormSubmit} className="signup-form">
                {error && (
                  <div className="error-message">
                    <i className="fas fa-exclamation-triangle"></i>
                    <span>{error}</span>
                  </div>
                )}

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="name" className="form-label">
                      <i className="fas fa-user"></i>
                      Full Name *
                    </label>
                    <input
                      type="text"
                      id="name"
                      name="name"
                      value={formData.name}
                      onChange={handleInputChange}
                      className="form-control"
                      placeholder="Enter your full name"
                      required
                      disabled={loading}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="age" className="form-label">
                      <i className="fas fa-calendar"></i>
                      Age *
                    </label>
                    <input
                      type="number"
                      id="age"
                      name="age"
                      value={formData.age}
                      onChange={handleInputChange}
                      className="form-control"
                      placeholder="Your age"
                      min="18"
                      max="100"
                      required
                      disabled={loading}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="email" className="form-label">
                    <i className="fas fa-envelope"></i>
                    Email Address *
                  </label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    className="form-control"
                    placeholder="your.name@mcsholding.com"
                    required
                    disabled={loading}
                  />
                  <small className="form-hint">
                    Only @mcsholding.com email addresses are accepted
                  </small>
                </div>

                <div className="form-group">
                  <label htmlFor="phone" className="form-label">
                    <i className="fas fa-phone"></i>
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    id="phone"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    className="form-control"
                    placeholder="+1234567890"
                    required
                    disabled={loading}
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="department" className="form-label">
                      <i className="fas fa-building"></i>
                      Department *
                    </label>
                    <select
                      id="department"
                      name="department"
                      value={formData.department}
                      onChange={handleInputChange}
                      className="form-control"
                      required
                      disabled={loading || departmentsLoading}
                    >
                      <option value="">
                        {departmentsLoading ? 'Loading departments...' : 'Select your department'}
                      </option>
                      {departments.map(dept => (
                        <option key={dept} value={dept}>{dept}</option>
                      ))}
                    </select>
                    {departmentsLoading && (
                      <small className="form-hint">
                        <i className="fas fa-spinner fa-spin"></i>
                        Loading departments from server...
                      </small>
                    )}
                  </div>

                  <div className="form-group">
                    <label htmlFor="position" className="form-label">
                      <i className="fas fa-briefcase"></i>
                      Position
                    </label>
                    <input
                      type="text"
                      id="position"
                      name="position"
                      value={formData.position}
                      onChange={handleInputChange}
                      className="form-control"
                      placeholder="Your job title"
                      disabled={loading}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn btn-primary signup-btn"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <div className="loading-spinner"></div>
                      Sending Verification...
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
              <form onSubmit={handleOTPSubmit} className="signup-form">
                {error && (
                  <div className="error-message">
                    <i className="fas fa-exclamation-triangle"></i>
                    <span>{error}</span>
                  </div>
                )}

                <div className="otp-info">
                  <p>We sent a verification code to:</p>
                  <strong>{formData.email}</strong>
                  <button
                    type="button"
                    className="link-button"
                    onClick={goBack}
                    disabled={loading}
                  >
                    Change details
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
                  className="btn btn-primary signup-btn"
                  disabled={loading || otp.length !== 6}
                >
                  {loading ? (
                    <>
                      <div className="loading-spinner"></div>
                      Creating Account...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-user-check"></i>
                      Create Account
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

            <div className="signup-footer">
              <div className="login-link">
                <p>Already have an account?</p>
                <Link to="/login" className="link-primary">
                  <i className="fas fa-sign-in-alt"></i>
                  Sign In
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

export default Signup;
