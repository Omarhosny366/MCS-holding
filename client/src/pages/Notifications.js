import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/Layout/Header';
import Footer from '../components/Layout/Footer';
import { useNotifications } from '../contexts/NotificationContext';
import './Notifications.css';

const Notifications = () => {
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    removeNotification,
    clearAllNotifications
  } = useNotifications();

  const [filterType, setFilterType] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  const formatTimeAgo = (timestamp) => {
    const now = new Date();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes} minute${minutes !== 1 ? 's' : ''} ago`;
    if (hours < 24) return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
    if (days < 7) return `${days} day${days !== 1 ? 's' : ''} ago`;
    return timestamp.toLocaleDateString();
  };

  const formatFullDate = (timestamp) => {
    return timestamp.toLocaleString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Filter notifications
  const filteredNotifications = notifications.filter(notification => {
    if (filterType !== 'all' && notification.type !== filterType) return false;
    if (filterStatus === 'read' && !notification.isRead) return false;
    if (filterStatus === 'unread' && notification.isRead) return false;
    return true;
  });

  const handleNotificationClick = (notification) => {
    if (!notification.isRead) {
      markAsRead(notification.id);
    }
  };

  const notificationTypes = [
    { value: 'all', label: 'All Types', icon: 'fas fa-list' },
    { value: 'booking', label: 'Bookings', icon: 'fas fa-calendar-plus' },
    { value: 'benefit', label: 'Benefits', icon: 'fas fa-file-alt' },
    { value: 'system', label: 'System', icon: 'fas fa-sync-alt' },
    { value: 'quote', label: 'Quotes', icon: 'fas fa-heart' },
    { value: 'announcement', label: 'Announcements', icon: 'fas fa-bullhorn' },
    { value: 'photo', label: 'Photos', icon: 'fas fa-image' }
  ];

  return (
    <div className="notifications-page">
      <Header />

      <main className="notifications-main">
        <section className="notifications-header">
          <div className="container">
            <div className="header-content">
              <div className="header-text">
                <div className="breadcrumb">
                  <Link to="/" className="breadcrumb-link">
                    <i className="fas fa-home"></i>
                    Home
                  </Link>
                  <i className="fas fa-chevron-right"></i>
                  <span>Notifications</span>
                </div>
                <h1 className="page-title">
                  <i className="far fa-dot-circle"></i>
                  System Notifications
                  {unreadCount > 0 && (
                    <span className="unread-count-badge">{unreadCount}</span>
                  )}
                </h1>
                <p className="page-subtitle">
                  Stay updated with the latest activities and announcements
                </p>
              </div>
              <div className="header-actions">
                {unreadCount > 0 && (
                  <button 
                    onClick={markAllAsRead}
                    className="btn btn-secondary"
                  >
                    <i className="fas fa-check-double"></i>
                    Mark All Read
                  </button>
                )}
                {notifications.length > 0 && (
                  <button 
                    onClick={clearAllNotifications}
                    className="btn btn-outline btn-error"
                  >
                    <i className="fas fa-trash"></i>
                    Clear All
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="notifications-filters">
          <div className="container">
            <div className="filter-controls">
              <div className="filter-section">
                <label className="filter-label">Type:</label>
                <div className="filter-buttons">
                  {notificationTypes.map(type => (
                    <button
                      key={type.value}
                      onClick={() => setFilterType(type.value)}
                      className={`filter-btn ${filterType === type.value ? 'active' : ''}`}
                    >
                      <i className={type.icon}></i>
                      {type.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="filter-section">
                <label className="filter-label">Status:</label>
                <div className="filter-buttons">
                  <button
                    onClick={() => setFilterStatus('all')}
                    className={`filter-btn ${filterStatus === 'all' ? 'active' : ''}`}
                  >
                    All
                  </button>
                  <button
                    onClick={() => setFilterStatus('unread')}
                    className={`filter-btn ${filterStatus === 'unread' ? 'active' : ''}`}
                  >
                    Unread ({notifications.filter(n => !n.isRead).length})
                  </button>
                  <button
                    onClick={() => setFilterStatus('read')}
                    className={`filter-btn ${filterStatus === 'read' ? 'active' : ''}`}
                  >
                    Read ({notifications.filter(n => n.isRead).length})
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="notifications-content">
          <div className="container">
            <div className="notifications-stats">
              <div className="stat-card">
                <div className="stat-icon">
                  <i className="far fa-dot-circle"></i>
                </div>
                <div className="stat-content">
                  <span className="stat-number">{notifications.length}</span>
                  <span className="stat-label">Total Notifications</span>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon unread">
                  <i className="fas fa-envelope"></i>
                </div>
                <div className="stat-content">
                  <span className="stat-number">{unreadCount}</span>
                  <span className="stat-label">Unread</span>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon read">
                  <i className="fas fa-envelope-open"></i>
                </div>
                <div className="stat-content">
                  <span className="stat-number">{notifications.length - unreadCount}</span>
                  <span className="stat-label">Read</span>
                </div>
              </div>
            </div>

            {filteredNotifications.length > 0 ? (
              <div className="notifications-list">
                {filteredNotifications.map((notification) => (
                  <div
                    key={notification.id}
                    className={`notification-card ${!notification.isRead ? 'unread' : ''} ${notification.color}`}
                    onClick={() => handleNotificationClick(notification)}
                  >
                    <div className="notification-card-header">
                      <div className="notification-card-icon">
                        <i className={notification.icon}></i>
                      </div>
                      <div className="notification-card-info">
                        <h3 className="notification-card-title">
                          {notification.title}
                          {!notification.isRead && <span className="unread-dot"></span>}
                        </h3>
                        <div className="notification-card-meta">
                          <span className="notification-time" title={formatFullDate(notification.timestamp)}>
                            <i className="fas fa-clock"></i>
                            {formatTimeAgo(notification.timestamp)}
                          </span>
                          <span className={`notification-type-badge type-${notification.type}`}>
                            {notification.type.charAt(0).toUpperCase() + notification.type.slice(1)}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeNotification(notification.id);
                        }}
                        className="notification-remove-btn"
                        title="Remove notification"
                      >
                        <i className="fas fa-times"></i>
                      </button>
                    </div>

                    <div className="notification-card-content">
                      <p className="notification-message">{notification.message}</p>
                    </div>

                    <div className="notification-card-footer">
                      <div className="notification-actions">
                        {!notification.isRead && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              markAsRead(notification.id);
                            }}
                            className="btn btn-sm btn-primary"
                          >
                            Mark as Read
                          </button>
                        )}
                      </div>
                      <span className="notification-full-date">
                        {formatFullDate(notification.timestamp)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="no-notifications-found">
                <div className="no-notifications-icon">
                  <i className="fas fa-search"></i>
                </div>
                <h3>No notifications found</h3>
                <p>Try adjusting your filters to see more notifications.</p>
                <button 
                  onClick={() => {
                    setFilterType('all');
                    setFilterStatus('all');
                  }}
                  className="btn btn-primary"
                >
                  Reset Filters
                </button>
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default Notifications;
