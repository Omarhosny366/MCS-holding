import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const NotificationContext = createContext();

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};

export const NotificationProvider = ({ children }) => {
  console.log('NotificationProvider initializing...');
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadDemoNotifications = useCallback(async () => {
    try {
      const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:3001/api'}/notifications/demo`, {
        headers: {
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        const notificationsData = data.data?.notifications || [];
        
        // Transform backend data to frontend format
        const transformedNotifications = notificationsData.map(notif => ({
          id: notif.id,
          title: notif.title,
          message: notif.message,
          type: notif.type,
          isRead: notif.isRead,
          timestamp: new Date(notif.createdAt),
          icon: notif.metadata?.icon || 'fas fa-bell',
          color: notif.metadata?.color || 'primary',
          priority: notif.metadata?.priority || 'normal'
        }));

        // Only update if notifications actually changed
        setNotifications(prev => {
          const hasChanged = JSON.stringify(prev) !== JSON.stringify(transformedNotifications);
          return hasChanged ? transformedNotifications : prev;
        });
        
        // Only update unread count if it changed
        const newUnreadCount = data.unreadCount || 0;
        setUnreadCount(prev => prev !== newUnreadCount ? newUnreadCount : prev);
      } else {
        console.error('Failed to load demo notifications');
        setNotifications([]);
        setUnreadCount(0);
      }
    } catch (error) {
      console.error('Error loading demo notifications:', error);
      setNotifications([]);
      setUnreadCount(0);
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      
      if (!token) {
        // If no token, load demo notifications
        console.log('No token found, loading demo notifications');
        await loadDemoNotifications();
        setLoading(false);
        return;
      }

      // Add timeout to prevent hanging on slow DB connections
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

      const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:3001/api'}/notifications?limit=50`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const notificationsData = data.data?.notifications || [];
        
        // Transform backend data to frontend format
        const transformedNotifications = notificationsData.map(notif => ({
          id: notif._id || notif.id,
          title: notif.title,
          message: notif.message,
          type: notif.type,
          isRead: notif.isRead,
          timestamp: new Date(notif.createdAt),
          icon: notif.metadata?.icon || 'fas fa-bell',
          color: notif.metadata?.color || 'primary',
          priority: notif.metadata?.priority || 'normal'
        }));

        // Only update if notifications actually changed
        setNotifications(prev => {
          const hasChanged = JSON.stringify(prev) !== JSON.stringify(transformedNotifications);
          return hasChanged ? transformedNotifications : prev;
        });
        
        // Only update unread count if it changed
        const newUnreadCount = data.unreadCount || 0;
        setUnreadCount(prev => prev !== newUnreadCount ? newUnreadCount : prev);
      } else if (response.status === 401) {
        // Unauthorized - try demo notifications as fallback
        console.log('Auth failed, falling back to demo notifications');
        await loadDemoNotifications();
      } else {
        console.error('Failed to load notifications');
        await loadDemoNotifications();
      }
    } catch (error) {
      if (error.name === 'AbortError') {
        console.warn('Notification loading timed out after 5 seconds');
      } else {
        console.error('Error loading notifications:', error);
      }
      await loadDemoNotifications();
    } finally {
      setLoading(false);
    }
  }, [loadDemoNotifications]);

  // Load real notifications from backend
  useEffect(() => {
    loadNotifications();
    
    // Set up interval to sync notifications every 5 minutes (reduced frequency due to MongoDB issues)
    const syncInterval = setInterval(() => {
      loadNotifications();
    }, 300000); // Changed from 2 minutes to 5 minutes due to DB connection issues

    return () => {
      clearInterval(syncInterval);
    };
  }, [loadNotifications]);

  const markAsRead = async (notificationId) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:3001/api'}/notifications/${notificationId}/read`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        setNotifications(prev => 
          prev.map(notif => 
            notif.id === notificationId ? { ...notif, isRead: true } : notif
          )
        );
        setUnreadCount(prev => Math.max(0, prev - 1));
      } else {
        console.error('Failed to mark notification as read');
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:3001/api'}/notifications/mark-all-read`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        setNotifications(prev => 
          prev.map(notif => ({ ...notif, isRead: true }))
        );
        setUnreadCount(0);
      } else {
        console.error('Failed to mark all notifications as read');
      }
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  };

  const addNotification = (notification) => {
    const newNotification = {
      id: Date.now(),
      isRead: false,
      timestamp: new Date(),
      ...notification
    };
    
    setNotifications(prev => [newNotification, ...prev]);
    setUnreadCount(prev => prev + 1);
  };

  const removeNotification = async (notificationId) => {
    try {
      const token = localStorage.getItem('token');
      
      if (!token) {
        // Handle demo notifications (client-side only)
        const notification = notifications.find(n => n.id === notificationId);
        if (notification && !notification.isRead) {
          setUnreadCount(prev => Math.max(0, prev - 1));
        }
        
        setNotifications(prev => 
          prev.filter(notif => notif.id !== notificationId)
        );
        return;
      }

      const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:3001/api'}/notifications/${notificationId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const notification = notifications.find(n => n.id === notificationId);
        if (notification && !notification.isRead) {
          setUnreadCount(prev => Math.max(0, prev - 1));
        }
        
        setNotifications(prev => 
          prev.filter(notif => notif.id !== notificationId)
        );
      } else {
        console.error('Failed to remove notification');
      }
    } catch (error) {
      console.error('Error removing notification:', error);
    }
  };

  const clearAllNotifications = async () => {
    try {
      const token = localStorage.getItem('token');
      
      if (!token) {
        // Handle demo notifications (client-side only)
        setNotifications([]);
        setUnreadCount(0);
        return;
      }

      const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:3001/api'}/notifications/clear-all`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        setNotifications([]);
        setUnreadCount(0);
      } else {
        console.error('Failed to clear all notifications');
      }
    } catch (error) {
      console.error('Error clearing all notifications:', error);
    }
  };

  const refreshNotifications = () => {
    loadNotifications();
  };

  const value = {
    notifications,
    unreadCount,
    loading,
    markAsRead,
    markAllAsRead,
    addNotification,
    removeNotification,
    clearAllNotifications,
    refreshNotifications,
    loadNotifications
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
};