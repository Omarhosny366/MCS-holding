import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useNotifications } from '../../contexts/NotificationContext';
import NotificationPanel from '../Notifications/NotificationPanel';
import './Header.css';

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [showNotifications, setShowNotifications] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const notificationButtonRef = useRef(null);

  // Check if current route is a public auth route
  const isAuthRoute = ['/login', '/signup', '/admin-login'].includes(location.pathname);

  useEffect(() => {
    // Update time every minute
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);

    return () => clearInterval(timer);
  }, []);

  // Add/remove menu-open class to body when menu state changes
  useEffect(() => {
    if (isMenuOpen) {
      document.body.classList.add('menu-open');
    } else {
      document.body.classList.remove('menu-open');
    }

    // Cleanup on unmount
    return () => {
      document.body.classList.remove('menu-open');
    };
  }, [isMenuOpen]);

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      console.error('Logout error:', error);
      navigate('/login');
    }
  };

  const formatTime = (date) => {
    return date.toLocaleString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <header className="header">
      <div className="header-container">
        {/* Logo Section */}
        <div className="header-logo">
          <Link to="/" className="logo-link">
            <img 
              src="/images/logo-mcs-white.png" 
              alt="MCS Holdings" 
              className="logo-image"
            />
            <div className="logo-text">
              <span className="company-name">MCS Holdings</span>
              <span className="portal-subtitle">Company Portal</span>
            </div>
          </Link>
        </div>

        {/* Right Section - Essential Actions Only */}
        <div className="header-actions">
          {/* Notifications - Keep visible as it's important */}
          {isAuthenticated && !isAuthRoute && (
            <button 
              ref={notificationButtonRef}
              onClick={() => setShowNotifications(!showNotifications)}
              className="header-notification-btn"
              aria-label="View notifications"
            >
              <div className="notification-icon">
                <i className="fas fa-bell"></i>
                {unreadCount > 0 && (
                  <span className="notification-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
                )}
              </div>
            </button>
          )}

          {/* Menu Toggle Button */}
          <button 
            className="menu-toggle-btn"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            aria-label="Toggle menu"
          >
            <span className={`hamburger ${isMenuOpen ? 'hamburger-open' : ''}`}>
              <span></span>
              <span></span>
              <span></span>
            </span>
          </button>
        </div>
      </div>

      {/* Slide-out Menu */}
      <div className={`slide-menu ${isMenuOpen ? 'slide-menu-open' : ''}`}>
        <div className="slide-menu-content">
          {/* User Info Section */}
          {isAuthenticated && user && !isAuthRoute && (
            <div className="menu-user-section">
              <div className="menu-user-info">
                <div className="menu-user-avatar">
                  <i className="fas fa-user-circle"></i>
                </div>
                <div className="menu-user-details">
                  <span className="menu-user-name">{user.name}</span>
                  <span className="menu-user-department">{user.department}</span>
                </div>
              </div>
              
              {/* Date and Time */}
              <div className="menu-datetime">
                <i className="fas fa-clock"></i>
                <span className="menu-time">{formatTime(currentTime)}</span>
              </div>
            </div>
          )}

          {/* Navigation Links */}
          <nav className="menu-nav">
            <ul className="menu-nav-list">
              {isAuthenticated && !isAuthRoute ? (
                <>
                  <li className="menu-nav-item">
                    <Link to="/" className="menu-nav-link" onClick={() => setIsMenuOpen(false)}>
                      <i className="fas fa-home"></i>
                      <span>Home</span>
                    </Link>
                  </li>
                  <li className="menu-nav-item">
                    <Link to="/benefits" className="menu-nav-link" onClick={() => setIsMenuOpen(false)}>
                      <i className="fas fa-gift"></i>
                      <span>Benefits</span>
                    </Link>
                  </li>
                  <li className="menu-nav-item">
                    <Link to="/booking" className="menu-nav-link" onClick={() => setIsMenuOpen(false)}>
                      <i className="fas fa-calendar-alt"></i>
                      <span>Book Room</span>
                    </Link>
                  </li>
                  <li className="menu-nav-item">
                    <Link to="/notifications" className="menu-nav-link" onClick={() => setIsMenuOpen(false)}>
                      <i className="fas fa-bell"></i>
                      <span>All Notifications</span>
                    </Link>
                  </li>

                  {/* Admin Section */}
                  {user && user.role === 'admin' && (
                    <>
                      <li className="menu-divider"></li>
                      <li className="menu-nav-item">
                        <Link to="/admin" className="menu-nav-link admin-link" onClick={() => setIsMenuOpen(false)}>
                          <i className="fas fa-cog"></i>
                          <span>Admin Panel</span>
                        </Link>
                      </li>
                    </>
                  )}

                  {/* WiFi Status */}
                  <li className="menu-divider"></li>
                  <li className="menu-status-item">
                    <div className="menu-wifi-status">
                      <i className="fas fa-wifi"></i>
                      <span>Connected to MCS Network</span>
                    </div>
                  </li>

                  {/* Logout */}
                  <li className="menu-divider"></li>
                  <li className="menu-nav-item">
                    <button onClick={() => { handleLogout(); setIsMenuOpen(false); }} className="menu-nav-link logout-link">
                      <i className="fas fa-sign-out-alt"></i>
                      <span>Logout</span>
                    </button>
                  </li>
                </>
              ) : isAuthRoute ? (
                /* Auth routes menu */
                <>
                  <li className="menu-nav-item">
                    <Link to="/login" className="menu-nav-link" onClick={() => setIsMenuOpen(false)}>
                      <i className="fas fa-sign-in-alt"></i>
                      <span>Login</span>
                    </Link>
                  </li>
                  <li className="menu-nav-item">
                    <Link to="/signup" className="menu-nav-link" onClick={() => setIsMenuOpen(false)}>
                      <i className="fas fa-user-plus"></i>
                      <span>Sign Up</span>
                    </Link>
                  </li>
                  <li className="menu-nav-item">
                    <Link to="/admin-login" className="menu-nav-link admin-link" onClick={() => setIsMenuOpen(false)}>
                      <i className="fas fa-user-shield"></i>
                      <span>Admin Login</span>
                    </Link>
                  </li>
                </>
              ) : null}
            </ul>
          </nav>
        </div>
      </div>

      {/* Menu Overlay */}
      {isMenuOpen && (
        <div 
          className="menu-overlay" 
          onClick={() => setIsMenuOpen(false)}
        ></div>
      )}

      {/* Notification Panel */}
      <div className="notification-container">
        <NotificationPanel 
          isOpen={showNotifications}
          onClose={() => setShowNotifications(false)}
          anchorRef={notificationButtonRef}
        />
      </div>
    </header>
  );
};

export default Header;
