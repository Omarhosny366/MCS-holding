import React, { useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useNotifications } from '../../contexts/NotificationContext';
import './NotificationPanel.css';

const NotificationPanel = ({ isOpen, onClose, anchorRef }) => {
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    removeNotification,
    clearAllNotifications
  } = useNotifications();
  
  const panelRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        panelRef.current && 
        !panelRef.current.contains(event.target) &&
        anchorRef.current && 
        !anchorRef.current.contains(event.target)
      ) {
        onClose();
      }
    };

    const handleEscapeKey = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscapeKey);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
        document.removeEventListener('keydown', handleEscapeKey);
      };
    }
  }, [isOpen, onClose, anchorRef]);

  const formatTimeAgo = (timestamp) => {
    const now = new Date();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return timestamp.toLocaleDateString();
  };

  const handleNotificationClick = (notification) => {
    if (!notification.isRead) {
      markAsRead(notification.id);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="notification-panel" ref={panelRef}>
      {/* Header */}
      <div className="notification-header">
        <div className="notification-title">
          <i className="far fa-dot-circle"></i>
          <h3>Notifications</h3>
          {unreadCount > 0 && (
            <span className="unread-badge">{unreadCount}</span>
          )}
        </div>
        
        <div className="notification-actions">
          {unreadCount > 0 && (
            <button 
              onClick={markAllAsRead}
              className="btn-text"
              title="Mark all as read"
            >
              Mark all read
            </button>
          )}
          {notifications.length > 0 && (
            <button 
              onClick={clearAllNotifications}
              className="btn-text btn-danger"
              title="Clear all notifications"
            >
              <i className="fas fa-trash"></i>
            </button>
          )}
        </div>
      </div>

      {/* Notifications List */}
      <div className="notification-list">
        {notifications.length > 0 ? (
          notifications.map((notification) => (
            <div
              key={notification.id}
              className={`notification-item ${!notification.isRead ? 'unread' : ''} ${notification.color}`}
              onClick={() => handleNotificationClick(notification)}
            >
              <div className="notification-icon">
                <i className={notification.icon}></i>
              </div>
              
              <div className="notification-content">
                <div className="notification-item-header">
                  <h4 className="notification-item-title">
                    {notification.title}
                    {!notification.isRead && <span className="unread-dot"></span>}
                  </h4>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeNotification(notification.id);
                    }}
                    className="notification-remove"
                    title="Remove notification"
                  >
                    <i className="fas fa-times"></i>
                  </button>
                </div>
                
                <p className="notification-message">{notification.message}</p>
                
                <div className="notification-meta">
                  <span className="notification-time">
                    {formatTimeAgo(notification.timestamp)}
                  </span>
                  <span className={`notification-type type-${notification.type}`}>
                    {notification.type.charAt(0).toUpperCase() + notification.type.slice(1)}
                  </span>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="no-notifications">
            <div className="no-notifications-icon">
              <i className="far fa-circle"></i>
            </div>
            <h4>No notifications</h4>
            <p>You're all caught up! Check back later for updates.</p>
          </div>
        )}
      </div>

      {/* Footer */}
      {notifications.length > 0 && (
        <div className="notification-footer">
          <Link to="/notifications" className="btn-text" onClick={onClose}>
            View all notifications
            <i className="fas fa-arrow-right"></i>
          </Link>
        </div>
      )}
    </div>
  );
};

export default NotificationPanel;
