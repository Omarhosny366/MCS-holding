import React, { useState } from 'react';
import DepartmentFilter from './DepartmentFilter';
import './NotificationCard.css';

const NotificationCard = ({ 
  title = "Send Push Notification",
  onSendNotification,
  disabled = false,
  defaultAudience = { type: 'all' },
  showPreview = true,
  compact = false
}) => {
  const [selectedAudience, setSelectedAudience] = useState(defaultAudience);
  const [notificationData, setNotificationData] = useState({
    title: '',
    message: '',
    type: 'info',
    priority: 'normal',
    emailEnabled: true
  });
  const [isExpanded, setIsExpanded] = useState(!compact);
  const [sending, setSending] = useState(false);

  const handleAudienceChange = (audience) => {
    setSelectedAudience(audience);
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setNotificationData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSendNotification = async () => {
    if (!notificationData.title.trim() || !notificationData.message.trim()) {
      alert('Please fill in both title and message fields.');
      return;
    }

    setSending(true);
    try {
      const payload = {
        ...notificationData,
        targetAudience: selectedAudience
      };

      if (onSendNotification) {
        await onSendNotification(payload);
      }
    } catch (error) {
      console.error('Error sending notification:', error);
    } finally {
      setSending(false);
    }
  };

  const getAudienceDescription = () => {
    switch (selectedAudience.type) {
      case 'all':
        return 'All company employees';
      case 'department':
        return `${selectedAudience.value} department`;
      case 'departments':
        const count = selectedAudience.values?.length || 0;
        return `${count} selected department${count !== 1 ? 's' : ''}`;
      case 'role':
        return `${selectedAudience.value === 'admin' ? 'Administrators' : 'Regular users'}`;
      default:
        return 'No audience selected';
    }
  };

  const getPriorityIcon = () => {
    switch (notificationData.priority) {
      case 'high': return '🔴';
      case 'normal': return '🟡';
      case 'low': return '🟢';
      default: return '🔔';
    }
  };

  const getNotificationTypeIcon = () => {
    switch (notificationData.type) {
      case 'success': return 'fas fa-check-circle';
      case 'warning': return 'fas fa-exclamation-triangle';
      case 'error': return 'fas fa-times-circle';
      case 'announcement': return 'fas fa-bullhorn';
      case 'reminder': return 'fas fa-clock';
      default: return 'fas fa-info-circle';
    }
  };

  return (
    <div className={`notification-card ${compact ? 'compact' : ''} ${disabled ? 'disabled' : ''}`}>
      {/* Card Header */}
      <div className="notification-card-header" onClick={() => !disabled && setIsExpanded(!isExpanded)}>
        <div className="card-title">
          <i className="fas fa-bell"></i>
          <h3>{title}</h3>
          {!isExpanded && selectedAudience.type !== 'all' && (
            <span className="audience-badge">{getAudienceDescription()}</span>
          )}
        </div>
        <div className="card-controls">
          {isExpanded && (
            <span className="priority-indicator" title={`${notificationData.priority} priority`}>
              {getPriorityIcon()}
            </span>
          )}
          <button 
            type="button" 
            className="expand-toggle"
            disabled={disabled}
            aria-label={isExpanded ? 'Collapse' : 'Expand'}
          >
            <i className={`fas fa-chevron-${isExpanded ? 'up' : 'down'}`}></i>
          </button>
        </div>
      </div>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="notification-card-content">
          {/* Notification Content Form */}
          <div className="notification-form">
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="notif-title" className="form-label">
                  <i className="fas fa-heading"></i>
                  Notification Title
                </label>
                <input
                  type="text"
                  id="notif-title"
                  name="title"
                  value={notificationData.title}
                  onChange={handleInputChange}
                  className="form-input"
                  placeholder="Enter notification title..."
                  disabled={disabled || sending}
                  maxLength="100"
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="notif-type" className="form-label">
                  <i className={getNotificationTypeIcon()}></i>
                  Type
                </label>
                <select
                  id="notif-type"
                  name="type"
                  value={notificationData.type}
                  onChange={handleInputChange}
                  className="form-select"
                  disabled={disabled || sending}
                >
                  <option value="info">📢 Information</option>
                  <option value="announcement">📯 Announcement</option>
                  <option value="success">✅ Success</option>
                  <option value="warning">⚠️ Warning</option>
                  <option value="error">❌ Error</option>
                  <option value="reminder">⏰ Reminder</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="notif-message" className="form-label">
                <i className="fas fa-comment-alt"></i>
                Message Content
              </label>
              <textarea
                id="notif-message"
                name="message"
                value={notificationData.message}
                onChange={handleInputChange}
                className="form-textarea"
                placeholder="Enter your notification message here..."
                rows="3"
                disabled={disabled || sending}
                maxLength="500"
              />
              <div className="char-counter">
                {notificationData.message.length}/500 characters
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="notif-priority" className="form-label">
                  <i className="fas fa-flag"></i>
                  Priority
                </label>
                <select
                  id="notif-priority"
                  name="priority"
                  value={notificationData.priority}
                  onChange={handleInputChange}
                  className="form-select"
                  disabled={disabled || sending}
                >
                  <option value="low">🟢 Low Priority</option>
                  <option value="normal">🟡 Normal Priority</option>
                  <option value="high">🔴 High Priority</option>
                </select>
              </div>
              
              <div className="form-group">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    name="emailEnabled"
                    checked={notificationData.emailEnabled}
                    onChange={handleInputChange}
                    className="form-checkbox"
                    disabled={disabled || sending}
                  />
                  <span className="checkmark"></span>
                  <span className="checkbox-text">
                    <i className="fas fa-envelope"></i>
                    Also send email notification
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* Target Audience Selection */}
          <div className="audience-section">
            <DepartmentFilter
              selectedAudience={selectedAudience}
              onAudienceChange={handleAudienceChange}
              disabled={disabled || sending}
              showLabel={true}
              compact={true}
            />
          </div>

          {/* Preview Section */}
          {showPreview && (notificationData.title || notificationData.message) && (
            <div className="notification-preview">
              <h4 className="preview-header">
                <i className="fas fa-eye"></i>
                Preview
              </h4>
              <div className={`preview-card ${notificationData.type}`}>
                <div className="preview-icon">
                  <i className={getNotificationTypeIcon()}></i>
                </div>
                <div className="preview-content">
                  <div className="preview-title">
                    {notificationData.title || 'Notification Title'}
                  </div>
                  <div className="preview-message">
                    {notificationData.message || 'Your notification message will appear here...'}
                  </div>
                  <div className="preview-meta">
                    <span className="preview-priority">{getPriorityIcon()} {notificationData.priority}</span>
                    <span className="preview-audience">👥 {getAudienceDescription()}</span>
                    {notificationData.emailEnabled && (
                      <span className="preview-email">📧 Email included</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="card-actions">
            <div className="audience-summary">
              <i className="fas fa-users"></i>
              Sending to: <strong>{getAudienceDescription()}</strong>
            </div>
            <button
              type="button"
              onClick={handleSendNotification}
              className="btn btn-accent send-btn"
              disabled={disabled || sending || !notificationData.title.trim() || !notificationData.message.trim()}
            >
              {sending ? (
                <>
                  <div className="loading-spinner"></div>
                  Sending...
                </>
              ) : (
                <>
                  <i className="fas fa-paper-plane"></i>
                  Send Notification
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationCard;
