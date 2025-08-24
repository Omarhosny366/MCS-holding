import { useCallback } from 'react';
import { useNotifications } from '../contexts/NotificationContext';

/**
 * Universal notification hook for sending notifications across the application
 * Can be used by any page to send in-app notifications, push notifications, and email alerts
 */
export const useNotify = () => {
  const { addNotification } = useNotifications();

  // Send in-app notification (toast/banner style)
  const notifyInApp = useCallback((title, message, type = 'info', duration = 5000) => {
    addNotification({
      title,
      message,
      type,
      icon: getTypeIcon(type),
      color: getTypeColor(type),
      timestamp: new Date(),
      isRead: false
    });
  }, [addNotification]);

  // Send push notification via API
  const notifyPush = useCallback(async (notificationData) => {
    try {
      const token = localStorage.getItem('adminToken') || localStorage.getItem('token');
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';

      if (!token) {
        throw new Error('Authentication required. Please log in.');
      }

      // Default notification data
      const payload = {
        title: 'Notification',
        message: 'You have a new notification',
        type: 'info',
        priority: 'normal',
        emailEnabled: false,
        targetAudience: { type: 'all' },
        ...notificationData
      };

      const response = await fetch(`${apiUrl}/notifications/admin/broadcast`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          notifyInApp('Success', 'Push notification sent successfully!', 'success');
          return { success: true, data };
        } else {
          throw new Error(data.message || 'Failed to send notification');
        }
      } else {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Network error occurred');
      }
    } catch (error) {
      console.error('Push notification error:', error);
      notifyInApp('Error', `Failed to send notification: ${error.message}`, 'error');
      throw error;
    }
  }, [notifyInApp]);

  // Quick notification presets for common actions
  const notify = {
    // Success notifications
    success: (message, title = 'Success') => notifyInApp(title, message, 'success'),
    saved: (item = 'Item') => notifyInApp('Saved', `${item} has been saved successfully`, 'success'),
    updated: (item = 'Item') => notifyInApp('Updated', `${item} has been updated successfully`, 'success'),
    created: (item = 'Item') => notifyInApp('Created', `${item} has been created successfully`, 'success'),
    deleted: (item = 'Item') => notifyInApp('Deleted', `${item} has been deleted successfully`, 'success'),

    // Error notifications
    error: (message, title = 'Error') => notifyInApp(title, message, 'error'),
    failed: (action = 'Action') => notifyInApp('Failed', `${action} could not be completed`, 'error'),
    networkError: () => notifyInApp('Network Error', 'Please check your internet connection and try again', 'error'),
    authError: () => notifyInApp('Authentication Error', 'Please log in again to continue', 'error'),

    // Warning notifications
    warning: (message, title = 'Warning') => notifyInApp(title, message, 'warning'),
    unsaved: () => notifyInApp('Unsaved Changes', 'You have unsaved changes that will be lost', 'warning'),
    validation: (message) => notifyInApp('Validation Error', message, 'warning'),

    // Info notifications
    info: (message, title = 'Information') => notifyInApp(title, message, 'info'),
    loading: (action = 'Processing') => notifyInApp(action, 'Please wait while we process your request...', 'info', 2000),
    offline: () => notifyInApp('Offline', 'You are currently offline. Some features may be limited.', 'warning'),
    online: () => notifyInApp('Online', 'Connection restored. All features are now available.', 'success', 3000),

    // Announcement notifications
    announcement: (title, message, priority = 'normal') => {
      notifyInApp(`📢 ${title}`, message, 'announcement');
      // Also send as push notification if user has admin rights
      const userRole = localStorage.getItem('userRole');
      if (userRole === 'admin') {
        notifyPush({
          title: `📢 ${title}`,
          message,
          type: 'announcement',
          priority,
          emailEnabled: false,
          targetAudience: { type: 'all' }
        }).catch(() => {
          // Silently fail if push notification fails
        });
      }
    },

    // Booking-specific notifications
    booking: {
      confirmed: (roomName, date) => notifyInApp('Booking Confirmed', `Your booking for ${roomName} on ${date} has been confirmed`, 'success'),
      cancelled: (roomName) => notifyInApp('Booking Cancelled', `Your booking for ${roomName} has been cancelled`, 'info'),
      reminder: (roomName, time) => notifyInApp('Meeting Reminder', `Your meeting in ${roomName} starts at ${time}`, 'reminder'),
      conflict: () => notifyInApp('Booking Conflict', 'The selected time slot is no longer available', 'warning')
    },

    // Benefits-specific notifications
    benefits: {
      applied: (benefitName) => notifyInApp('Application Submitted', `Your application for ${benefitName} has been submitted`, 'success'),
      approved: (benefitName) => notifyInApp('Application Approved', `Your application for ${benefitName} has been approved`, 'success'),
      rejected: (benefitName) => notifyInApp('Application Status', `Your application for ${benefitName} requires additional information`, 'warning')
    },

    // Push notification methods
    push: {
      // Send to all users
      all: (title, message, options = {}) => notifyPush({
        title,
        message,
        targetAudience: { type: 'all' },
        ...options
      }),

      // Send to specific department
      department: (department, title, message, options = {}) => notifyPush({
        title,
        message,
        targetAudience: { type: 'department', value: department },
        ...options
      }),

      // Send to multiple departments
      departments: (departments, title, message, options = {}) => notifyPush({
        title,
        message,
        targetAudience: { type: 'departments', values: departments },
        ...options
      }),

      // Send to admins only
      admins: (title, message, options = {}) => notifyPush({
        title,
        message,
        targetAudience: { type: 'role', value: 'admin' },
        ...options
      }),

      // Send emergency notification
      emergency: (title, message) => notifyPush({
        title: `🚨 URGENT: ${title}`,
        message,
        type: 'error',
        priority: 'high',
        emailEnabled: true,
        targetAudience: { type: 'all' }
      })
    }
  };

  return {
    notify,
    notifyInApp,
    notifyPush
  };
};

// Helper functions
const getTypeIcon = (type) => {
  switch (type) {
    case 'success': return 'fas fa-check-circle';
    case 'error': return 'fas fa-times-circle';
    case 'warning': return 'fas fa-exclamation-triangle';
    case 'announcement': return 'fas fa-bullhorn';
    case 'reminder': return 'fas fa-clock';
    default: return 'fas fa-info-circle';
  }
};

const getTypeColor = (type) => {
  switch (type) {
    case 'success': return 'success';
    case 'error': return 'error';
    case 'warning': return 'warning';
    case 'announcement': return 'accent';
    case 'reminder': return 'secondary';
    default: return 'primary';
  }
};

export default useNotify;
