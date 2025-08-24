import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import './AuthHeader.css';

const AuthHeader = () => {
  const location = useLocation();

  const getPageTitle = () => {
    switch (location.pathname) {
      case '/login':
        return 'Welcome Back';
      case '/signup':
        return 'Join MCS Holdings';
      case '/admin-login':
        return 'Admin Access';
      default:
        return 'MCS Holdings Portal';
    }
  };

  const getPageSubtitle = () => {
    switch (location.pathname) {
      case '/login':
        return 'Sign in to access your company portal';
      case '/signup':
        return 'Create your account to get started';
      case '/admin-login':
        return 'Administrator login portal';
      default:
        return 'Company Portal Access';
    }
  };

  return (
    <header className="auth-header">
      <div className="auth-header-container">
        {/* Logo Section */}
        <div className="auth-header-logo">
          <Link to="/" className="auth-logo-link">
            <img 
              src="/images/logo-mcs-white.png" 
              alt="MCS Holdings" 
              className="auth-logo-image"
            />
            <div className="auth-logo-text">
              <span className="auth-company-name">MCS Holdings</span>
              <span className="auth-portal-subtitle">Company Portal</span>
            </div>
          </Link>
        </div>

        {/* Page Info Section */}
        <div className="auth-header-info">
          <h1 className="auth-page-title">{getPageTitle()}</h1>
          <p className="auth-page-subtitle">{getPageSubtitle()}</p>
        </div>

        {/* Navigation Links */}
        <div className="auth-header-nav">
          {location.pathname !== '/login' && (
            <Link to="/login" className="auth-nav-link">
              <i className="fas fa-sign-in-alt"></i>
              <span>Login</span>
            </Link>
          )}
          {location.pathname !== '/signup' && (
            <Link to="/signup" className="auth-nav-link">
              <i className="fas fa-user-plus"></i>
              <span>Sign Up</span>
            </Link>
          )}
          {location.pathname !== '/admin-login' && (
            <Link to="/admin-login" className="auth-nav-link admin-nav-link">
              <i className="fas fa-user-shield"></i>
              <span>Admin</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
};

export default AuthHeader;
