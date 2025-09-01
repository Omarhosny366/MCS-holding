import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Layout/Header';
import Footer from '../components/Layout/Footer';
import ProgressiveBookingForm from '../components/Booking/ProgressiveBookingForm';
import './ProgressiveBooking.css';

const ProgressiveBooking = () => {
  const navigate = useNavigate();
  const [showSuccess, setShowSuccess] = useState(false);
  const [bookingResult, setBookingResult] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [countdownSeconds, setCountdownSeconds] = useState(5);

  // Update current time every minute
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Countdown timer for success page
  useEffect(() => {
    if (showSuccess && countdownSeconds > 0) {
      const timer = setTimeout(() => setCountdownSeconds(prev => prev - 1), 1000);
      return () => clearTimeout(timer);
    } else if (showSuccess && countdownSeconds === 0) {
      navigate('/booking-calendar');
    }
  }, [showSuccess, countdownSeconds, navigate]);

  const handleBookingSuccess = (booking) => {
    setBookingResult(booking);
    setShowSuccess(true);
    setCountdownSeconds(5);
  };

  const handleCancel = () => {
    navigate('/dashboard');
  };

  const handleBookAnother = () => {
    setShowSuccess(false);
    setBookingResult(null);
    setCountdownSeconds(5);
  };

  if (showSuccess) {
    return (
      <div className="page-container">
        <Header />
        <div className="progressive-booking-page">
          <div className="success-container">
            <div className="success-card">
              <div className="success-animation">
                <div className="success-icon-wrapper">
                  <div className="success-icon">✅</div>
                  <div className="success-pulse"></div>
                </div>
              </div>
              <h2>🎉 Meeting Booked Successfully!</h2>
              <p className="success-subtitle">Your meeting has been created and calendar invitations have been sent to all attendees.</p>
              
              <div className="success-stats">
                <div className="stat-item">
                  <span className="stat-icon">📧</span>
                  <span className="stat-text">Invitations Sent</span>
                </div>
                <div className="stat-item">
                  <span className="stat-icon">📅</span>
                  <span className="stat-text">Calendar Updated</span>
                </div>
                <div className="stat-item">
                  <span className="stat-icon">🏢</span>
                  <span className="stat-text">Room Reserved</span>
                </div>
              </div>
            
              <div className="booking-details">
                <div className="detail-header">
                  <h3>📋 Meeting Details</h3>
                  <div className="booking-id">ID: #{bookingResult?._id?.slice(-6).toUpperCase()}</div>
                </div>
                
                <div className="detail-grid">
                  <div className="detail-card">
                    <div className="detail-icon">📝</div>
                    <div className="detail-content">
                      <span className="label">Meeting Title</span>
                      <span className="value">{bookingResult?.title}</span>
                    </div>
                  </div>
                  
                  <div className="detail-card">
                    <div className="detail-icon">🏢</div>
                    <div className="detail-content">
                      <span className="label">Room</span>
                      <span className="value">{bookingResult?.roomName}</span>
                    </div>
                  </div>
                  
                  <div className="detail-card">
                    <div className="detail-icon">📅</div>
                    <div className="detail-content">
                      <span className="label">Date & Time</span>
                      <span className="value">
                        {bookingResult?.start && new Date(bookingResult.start).toLocaleString('en-US', {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    </div>
                  </div>
                  
                  <div className="detail-card">
                    <div className="detail-icon">⏰</div>
                    <div className="detail-content">
                      <span className="label">Duration</span>
                      <span className="value">{bookingResult?.durationMinutes} minutes</span>
                    </div>
                  </div>
                  
                  <div className="detail-card">
                    <div className="detail-icon">👤</div>
                    <div className="detail-content">
                      <span className="label">Organizer</span>
                      <span className="value">{bookingResult?.organizer?.name}</span>
                    </div>
                  </div>
                  
                  {bookingResult?.invitees && bookingResult.invitees.length > 0 && (
                    <div className="detail-card full-width">
                      <div className="detail-icon">👥</div>
                      <div className="detail-content">
                        <span className="label">Attendees ({bookingResult.invitees.length})</span>
                        <div className="attendees-list">
                          {bookingResult.invitees.map((inv, index) => (
                            <span key={index} className="attendee-tag">{inv.name}</span>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            
              <div className="countdown-section">
                <div className="countdown-circle">
                  <div className="countdown-number">{countdownSeconds}</div>
                </div>
                <p className="countdown-text">
                  Redirecting to calendar in {countdownSeconds} second{countdownSeconds !== 1 ? 's' : ''}...
                </p>
              </div>
              
              <div className="success-actions">
                <button 
                  onClick={() => navigate('/booking-calendar')} 
                  className="primary-button"
                >
                  <span className="button-icon">📅</span>
                  View Calendar Now
                </button>
                <button 
                  onClick={handleBookAnother}
                  className="secondary-button"
                >
                  <span className="button-icon">➕</span>
                  Book Another Meeting
                </button>
              </div>
              
              <div className="quick-actions">
                <button 
                  onClick={() => navigate('/dashboard')} 
                  className="text-button"
                >
                  ← Back to Dashboard
                </button>
                <button 
                  onClick={() => navigate('/my-bookings')} 
                  className="text-button"
                >
                  View My Bookings →
                </button>
              </div>
          </div>
        </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="page-container">
      <Header />
      <div className="progressive-booking-page">
        <div className="page-header">
          <div className="header-content">
            <div className="title-section">
              <h1>📅 Book Meeting Room</h1>
              <p>Reserve your perfect meeting space in just 4 simple steps</p>
            </div>
            <div className="time-section">
              <div className="current-time">
                <span className="time-icon">🕐</span>
                <span className="time-text">
                  {currentTime.toLocaleString('en-US', {
                    weekday: 'short',
                    month: 'short', 
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
              </div>
            </div>
          </div>
          
          <div className="process-steps">
            <div className="step-item">
              <div className="step-number">1</div>
              <span>Choose Date</span>
            </div>
            <div className="step-divider">→</div>
            <div className="step-item">
              <div className="step-number">2</div>
              <span>Select Room</span>
            </div>
            <div className="step-divider">→</div>
            <div className="step-item">
              <div className="step-number">3</div>
              <span>Pick Time</span>
            </div>
            <div className="step-divider">→</div>
            <div className="step-item">
              <div className="step-number">4</div>
              <span>Add Details</span>
            </div>
          </div>
          
          <div className="helpful-tips">
            <div className="tip-card">
              <span className="tip-icon">💡</span>
              <span className="tip-text">Pro tip: Rooms are more available in the morning hours</span>
            </div>
            <div className="tip-card">
              <span className="tip-icon">⚡</span>
              <span className="tip-text">Quick booking: Select today's date for instant availability</span>
            </div>
          </div>
        </div>
        
        <div className="form-container">
          <ProgressiveBookingForm 
            onSuccess={handleBookingSuccess}
            onCancel={handleCancel}
          />
        </div>
        
        <div className="page-footer-info">
          <div className="info-cards">
            <div className="info-card">
              <div className="info-icon">🔒</div>
              <div className="info-content">
                <h4>Secure Booking</h4>
                <p>Your meetings are private and secure</p>
              </div>
            </div>
            <div className="info-card">
              <div className="info-icon">📧</div>
              <div className="info-content">
                <h4>Auto Invitations</h4>
                <p>Calendar invites sent automatically</p>
              </div>
            </div>
            <div className="info-card">
              <div className="info-icon">🔄</div>
              <div className="info-content">
                <h4>Easy Changes</h4>
                <p>Modify or cancel anytime from calendar</p>
              </div>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default ProgressiveBooking;
