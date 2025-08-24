const Notification = require('../models/Notification');
const User = require('../models/User');
const emailService = require('../services/emailService');
const asyncHandler = require('express-async-handler');

// @desc    Get user notifications
// @route   GET /api/notifications
// @access  Private
const getNotifications = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, type, status, unreadOnly } = req.query;
  const skip = (page - 1) * parseInt(limit);
  
  // Build query
  const query = {
    $or: [
      { recipient: req.user.id },
      { type: 'broadcast' }
    ]
  };
  
  if (type) query.type = type;
  if (status) query.status = status;
  if (unreadOnly === 'true') query.isRead = false;
  
  // Don't show expired notifications
  query.$and = [
    {
      $or: [
        { expiresAt: null },
        { expiresAt: { $gt: new Date() } }
      ]
    }
  ];

  const notifications = await Notification.find(query)
    .populate('createdBy', 'name profile.department')
    .sort({ createdAt: -1 })
    .limit(parseInt(limit))
    .skip(skip);

  const total = await Notification.countDocuments(query);
  const unreadCount = await Notification.countDocuments({
    $or: [{ recipient: req.user.id }, { type: 'broadcast' }],
    isRead: false,
    $and: [
      {
        $or: [
          { expiresAt: null },
          { expiresAt: { $gt: new Date() } }
        ]
      }
    ]
  });

  res.status(200).json({
    success: true,
    count: notifications.length,
    unreadCount,
    pagination: {
      page: parseInt(page),
      total,
      totalPages: Math.ceil(total / parseInt(limit))
    },
    data: { notifications }
  });
});

// @desc    Mark notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private
const markAsRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOne({
    _id: req.params.id,
    $or: [
      { recipient: req.user.id },
      { type: 'broadcast' }
    ]
  });

  if (!notification) {
    return res.status(404).json({
      success: false,
      message: 'Notification not found'
    });
  }

  await notification.markAsRead();

  res.status(200).json({
    success: true,
    message: 'Notification marked as read',
    data: { notification }
  });
});

// @desc    Mark all notifications as read
// @route   PUT /api/notifications/mark-all-read
// @access  Private
const markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    {
      $or: [
        { recipient: req.user.id },
        { type: 'broadcast' }
      ],
      isRead: false
    },
    {
      isRead: true,
      readAt: new Date(),
      status: 'read'
    }
  );

  res.status(200).json({
    success: true,
    message: 'All notifications marked as read'
  });
});

// @desc    Delete notification
// @route   DELETE /api/notifications/:id
// @access  Private
const deleteNotification = asyncHandler(async (req, res) => {
  const notification = await Notification.findOne({
    _id: req.params.id,
    $or: [
      { recipient: req.user.id },
      { type: 'broadcast' }
    ]
  });

  if (!notification) {
    return res.status(404).json({
      success: false,
      message: 'Notification not found'
    });
  }

  await Notification.findByIdAndDelete(req.params.id);

  res.status(200).json({
    success: true,
    message: 'Notification deleted successfully'
  });
});

// @desc    Clear all notifications
// @route   DELETE /api/notifications/clear-all
// @access  Private
const clearAllNotifications = asyncHandler(async (req, res) => {
  await Notification.deleteMany({
    $or: [
      { recipient: req.user.id },
      { type: 'broadcast' }
    ]
  });

  res.status(200).json({
    success: true,
    message: 'All notifications cleared successfully'
  });
});

// ADMIN ENDPOINTS

// @desc    Create notification for specific user
// @route   POST /api/notifications/admin/user/:userId
// @access  Private/Admin
const createUserNotification = asyncHandler(async (req, res) => {
  const { title, message, type, emailEnabled, priority, expiresAt } = req.body;
  const { userId } = req.params;

  const user = await User.findById(userId);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  const notification = await Notification.create({
    recipient: userId,
    type: type || 'system',
    title,
    message,
    metadata: {
      icon: getIconForType(type),
      color: getColorForType(type),
      priority: priority || 'normal'
    },
    emailNotification: { enabled: emailEnabled || false },
    expiresAt: expiresAt ? new Date(expiresAt) : null,
    createdBy: req.user.id
  });

  // Send email if enabled
  if (emailEnabled) {
    try {
      await emailService.sendNotificationEmail(user, notification);
      await notification.markEmailAsSent();
    } catch (error) {
      console.error('Failed to send notification email:', error);
    }
  }

  await notification.populate('createdBy', 'name profile.department');

  res.status(201).json({
    success: true,
    message: 'Notification created successfully',
    data: { notification }
  });
});

// @desc    Create broadcast notification
// @route   POST /api/notifications/admin/broadcast
// @access  Private/Admin
const createBroadcastNotification = asyncHandler(async (req, res) => {
  const { 
    title, 
    message, 
    type, 
    emailEnabled, 
    priority, 
    expiresAt,
    targetAudience 
  } = req.body;

  const notification = await Notification.createBroadcastNotification({
    title,
    message,
    priority,
    sendEmail: emailEnabled,
    icon: getIconForType(type),
    color: getColorForType(type)
  }, req.user.id);

  // Send emails if enabled
  if (emailEnabled) {
    try {
      let recipients;
      if (targetAudience === 'all') {
        recipients = await User.find({ isActive: true });
      } else if (targetAudience && targetAudience.type === 'department') {
        // Filter by department
        recipients = await User.find({ 
          department: targetAudience.value, 
          isActive: true 
        });
      } else if (targetAudience && targetAudience.type === 'departments') {
        // Filter by multiple departments
        recipients = await User.find({ 
          department: { $in: targetAudience.values }, 
          isActive: true 
        });
      } else if (targetAudience && targetAudience.type === 'role') {
        // Filter by role
        recipients = await User.find({ 
          role: targetAudience.value, 
          isActive: true 
        });
      } else {
        // Default to all users
        recipients = await User.find({ isActive: true });
      }

      const emailPromises = recipients.map(user => 
        emailService.sendNotificationEmail(user, notification)
      );
      
      await Promise.allSettled(emailPromises);
      await notification.markEmailAsSent();
      
      console.log(`✅ Broadcast notification sent to ${recipients.length} users (target: ${JSON.stringify(targetAudience)})`);
    } catch (error) {
      console.error('Failed to send broadcast emails:', error);
    }
  }

  await notification.populate('createdBy', 'name profile.department');

  res.status(201).json({
    success: true,
    message: 'Broadcast notification created successfully',
    data: { notification }
  });
});

// @desc    Get available departments for notification targeting
// @route   GET /api/notifications/admin/departments
// @access  Private/Admin
const getNotificationDepartments = asyncHandler(async (req, res) => {
  try {
    const departments = await User.getDepartmentStats();
    
    const departmentOptions = departments.map(dept => ({
      value: dept._id,
      label: dept._id,
      userCount: dept.count
    }));

    res.status(200).json({
      success: true,
      data: {
        departments: departmentOptions,
        totalDepartments: departmentOptions.length,
        totalUsers: departments.reduce((sum, dept) => sum + dept.count, 0)
      }
    });

  } catch (error) {
    console.error('Get notification departments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get departments'
    });
  }
});

// @desc    Get notification statistics
// @route   GET /api/notifications/admin/stats
// @access  Private/Admin
const getNotificationStats = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const end = endDate ? new Date(endDate) : new Date();

  const [totalNotifications, unreadNotifications, readNotifications] = await Promise.all([
    Notification.countDocuments({ 
      createdAt: { $gte: start, $lte: end }
    }),
    Notification.countDocuments({ 
      createdAt: { $gte: start, $lte: end },
      isRead: false
    }),
    Notification.countDocuments({ 
      createdAt: { $gte: start, $lte: end },
      isRead: true
    })
  ]);

  // Notifications by type
  const notificationsByType = await Notification.aggregate([
    {
      $match: {
        createdAt: { $gte: start, $lte: end }
      }
    },
    {
      $group: {
        _id: '$type',
        count: { $sum: 1 }
      }
    },
    {
      $sort: { count: -1 }
    }
  ]);

  res.status(200).json({
    success: true,
    data: {
      overview: {
        totalNotifications,
        unreadNotifications,
        readNotifications,
        readRate: totalNotifications > 0 ? Math.round((readNotifications / totalNotifications) * 100) : 0
      },
      notificationsByType,
      dateRange: { start, end }
    }
  });
});

// Helper functions
function getIconForType(type) {
  const iconMap = {
    booking: 'fas fa-calendar-plus',
    announcement: 'fas fa-bullhorn',
    benefit: 'fas fa-file-alt',
    quote: 'fas fa-heart',
    system: 'fas fa-sync-alt',
    photo: 'fas fa-image',
    broadcast: 'fas fa-broadcast-tower'
  };
  return iconMap[type] || 'fas fa-bell';
}

function getColorForType(type) {
  const colorMap = {
    booking: 'success',
    announcement: 'primary',
    benefit: 'info',
    quote: 'accent',
    system: 'warning',
    photo: 'secondary',
    broadcast: 'primary'
  };
  return colorMap[type] || 'primary';
}

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  clearAllNotifications,
  createUserNotification,
  createBroadcastNotification,
  getNotificationStats,
  getNotificationDepartments
};
