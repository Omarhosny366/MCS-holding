import React from 'react';
import './Footer.css';

const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="footer-container">
        <div className="footer-content">
          {/* Company Info */}
          <div className="footer-section company-info">
            <div className="footer-logo">
              <img 
                src="/images/logo-mcs-white.png" 
                alt="MCS Holdings" 
                className="footer-logo-image"
              />
              <div className="footer-logo-text">
                <h3>MCS Holdings</h3>
                <p>Company Portal</p>
              </div>
            </div>
            <p className="company-description">
              Connecting our team with seamless access to resources, updates, and collaboration tools.
            </p>
          </div>

          {/* Quick Links */}
          <div className="footer-section quick-links">
            <h4>Quick Links</h4>
            <ul>
              <li><a href="/">Home</a></li>
              <li><a href="/benefits">Employee Benefits</a></li>
              <li><a href="/booking">Meeting Rooms</a></li>
              <li><a href="/admin-login">Admin Access</a></li>
            </ul>
          </div>

          {/* Support */}
          <div className="footer-section support">
            <h4>Need Help?</h4>
            <ul>
              <li>
                <i className="fas fa-envelope"></i>
                <span>support@mcsholdings.com</span>
              </li>
              <li>
                <i className="fas fa-phone"></i>
                <span>+1 (555) 123-4567</span>
              </li>
              <li>
                <i className="fas fa-map-marker-alt"></i>
                <span>IT Support - Ext. 101</span>
              </li>
            </ul>
          </div>

          {/* Network Status */}
          <div className="footer-section network-status">
            <h4>Connection Status</h4>
            <div className="network-info">
              <div className="network-item">
                <i className="fas fa-wifi"></i>
                <span>MCS Holdings WiFi</span>
                <div className="status-indicator connected"></div>
              </div>
              <div className="network-item">
                <i className="fas fa-server"></i>
                <span>Portal Server</span>
                <div className="status-indicator connected"></div>
              </div>
              <div className="uptime-info">
                <small>99.9% Uptime</small>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Bottom */}
        <div className="footer-bottom">
          <div className="footer-bottom-content">
            <div className="copyright">
              <p>&copy; {currentYear} MCS Holdings. All rights reserved.</p>
            </div>
            
            <div className="footer-links">
              <a href="/privacy" className="footer-link">Privacy Policy</a>
              <a href="/terms" className="footer-link">Terms of Service</a>
              <a href="/security" className="footer-link">Security</a>
            </div>
            
            <div className="footer-version">
              <span className="version-badge">v1.0.0</span>
              <small>Last updated: Today</small>
            </div>
          </div>
        </div>
      </div>

      {/* Background Pattern */}
      <div className="footer-pattern">
        <div className="pattern-dot"></div>
        <div className="pattern-dot"></div>
        <div className="pattern-dot"></div>
        <div className="pattern-dot"></div>
        <div className="pattern-dot"></div>
      </div>
    </footer>
  );
};

export default Footer;
