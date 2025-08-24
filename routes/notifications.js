const express = require('express');
const {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  clearAllNotifications,
  createUserNotification,
  createBroadcastNotification,
  getNotificationStats,
  getNotificationDepartments
} = require('../controllers/notificationController');

const { protect, admin } = require('../middleware/auth');

const router = express.Router();

// Test/Demo route (no auth required) - for testing notification system
router.get('/demo', async (req, res) => {
  try {
    // Create sample notifications without requiring authentication
    const sampleNotifications = [
      {
        id: Date.now() + 1,
        title: 'Welcome to MCS Holdings Portal',
        message: 'Explore all the features available in your company portal including bookings, announcements, and benefits.',
        type: 'system',
        isRead: false,
        createdAt: new Date(Date.now() - 15 * 60 * 1000), // 15 minutes ago
        metadata: { icon: 'fas fa-info-circle', color: 'primary', priority: 'normal' }
      },
      {
        id: Date.now() + 2,
        title: 'New Meeting Room Available',
        message: 'Conference Room Alpha has been added to the booking system with state-of-the-art equipment.',
        type: 'booking',
        isRead: false,
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
        metadata: { icon: 'fas fa-calendar-plus', color: 'success', priority: 'normal' }
      },
      {
        id: Date.now() + 3,
        title: 'Daily Quote Updated',
        message: 'A new inspirational quote has been added to brighten your day!',
        type: 'quote',
        isRead: true,
        createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000), // 4 hours ago
        metadata: { icon: 'fas fa-heart', color: 'accent', priority: 'low' }
      }
    ];

    res.status(200).json({
      success: true,
      count: sampleNotifications.length,
      unreadCount: sampleNotifications.filter(n => !n.isRead).length,
      pagination: { page: 1, total: sampleNotifications.length, totalPages: 1 },
      data: { notifications: sampleNotifications }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error creating demo notifications' });
  }
});

// Protected user routes
router.get('/', protect, getNotifications);
router.put('/:id/read', protect, markAsRead);
router.put('/mark-all-read', protect, markAllAsRead);
router.delete('/:id', protect, deleteNotification);
router.delete('/clear-all', protect, clearAllNotifications);

// Admin routes
router.post('/admin/user/:userId', protect, admin, createUserNotification);
router.post('/admin/broadcast', protect, admin, createBroadcastNotification);
router.get('/admin/stats', protect, admin, getNotificationStats);
router.get('/admin/departments', protect, admin, getNotificationDepartments);

module.exports = router;
