const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const Announcement = require('../models/Announcement');
const Quote = require('../models/Quote');
const Benefit = require('../models/Benefit');
const BenefitApplication = require('../models/BenefitApplication');
const Photo = require('../models/Photo');
// Removed unused import

// @desc    Get admin dashboard statistics
// @route   GET /api/admin/dashboard/stats
// @access  Private/Admin
const getDashboardStats = asyncHandler(async (req, res) => {
  try {
    // Get all stats in parallel for better performance
    const [
      announcementStats,
      quoteStats,
      benefitStats,
      benefitApplicationStats,
      photoStats,
      userStats
    ] = await Promise.all([
      // Announcements
      Promise.all([
        Announcement.countDocuments(),
        Announcement.countDocuments({ status: 'published' }),
        Announcement.countDocuments({ status: 'draft' }),
        Announcement.countDocuments({
          createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
        })
      ]),
      
      // Quotes
      Promise.all([
        Quote.countDocuments(),
        Quote.countDocuments({ status: 'active' }),
        Quote.aggregate([
          { $unwind: '$reactions' },
          { $group: { _id: null, totalReactions: { $sum: 1 } } }
        ]),
        Quote.countDocuments({
          createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
        })
      ]),
      
      // Benefits
      Promise.all([
        Benefit.countDocuments(),
        Benefit.countDocuments({ status: 'active' })
      ]),
      
      // Benefit Applications
      Promise.all([
        BenefitApplication.countDocuments(),
        BenefitApplication.countDocuments({ status: 'pending' })
      ]),
      
      // Photos
      Photo.getPhotoStats(),
      
      // Users
      Promise.all([
        User.countDocuments({ isActive: true }),
        User.countDocuments({ role: 'admin' })
      ])
    ]);

    // Process results
    const stats = {
      announcements: {
        total: announcementStats[0],
        published: announcementStats[1],
        draft: announcementStats[2],
        thisWeek: announcementStats[3]
      },
      quotes: {
        total: quoteStats[0],
        active: quoteStats[1],
        reactions: quoteStats[2][0]?.totalReactions || 0,
        thisMonth: quoteStats[3]
      },
      benefits: {
        total: benefitStats[0],
        active: benefitStats[1],
        applications: benefitApplicationStats[0],
        pending: benefitApplicationStats[1]
      },
      photos: {
        total: photoStats[0]?.totalPhotos || 0,
        active: photoStats[0]?.statusBreakdown?.find(s => s.status === 'approved')?.count || 0,
        pending: photoStats[0]?.statusBreakdown?.find(s => s.status === 'pending')?.count || 0,
        storage: formatBytes(photoStats[0]?.totalSize || 0)
      },
      users: {
        total: userStats[0],
        admins: userStats[1]
      },
      // Placeholder for bookings (not implemented yet)
      bookings: {
        today: 0,
        thisWeek: 0,
        thisMonth: 0,
        rooms: 0
      },
      meetingRooms: {
        total: 0,
        active: 0,
        maintenance: 0,
        utilization: 0
      }
    };

    res.status(200).json({
      success: true,
      data: { stats }
    });

  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching dashboard statistics',
      error: error.message
    });
  }
});

// @desc    Get recent admin activity
// @route   GET /api/admin/dashboard/activity
// @access  Private/Admin
const getRecentActivity = asyncHandler(async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    // Get recent activities from different collections
    const [recentAnnouncements, recentQuotes, recentApplications, recentPhotos] = await Promise.all([
      Announcement.find()
        .populate('author', 'name')
        .sort({ createdAt: -1 })
        .limit(3)
        .select('title createdAt author status'),
      
      Quote.find()
        .populate('createdBy', 'name')
        .sort({ createdAt: -1 })
        .limit(3)
        .select('text createdAt createdBy status'),
      
      BenefitApplication.find()
        .populate('applicant', 'name')
        .sort({ createdAt: -1 })
        .limit(3)
        .select('createdAt applicant status metadata.applicationNumber'),
      
      Photo.find()
        .populate('uploadedBy', 'name')
        .sort({ createdAt: -1 })
        .limit(3)
        .select('title createdAt uploadedBy status')
    ]);

    // Combine and format activities
    const activities = [];

    recentAnnouncements.forEach(item => {
      activities.push({
        id: `announcement_${item._id}`,
        type: 'announcement',
        action: 'Announcement published',
        details: item.title,
        user: item.author?.name || 'Unknown',
        timestamp: item.createdAt,
        icon: 'fas fa-bullhorn',
        color: 'primary'
      });
    });

    recentQuotes.forEach(item => {
      activities.push({
        id: `quote_${item._id}`,
        type: 'quote',
        action: 'Quote added',
        details: item.text.substring(0, 50) + '...',
        user: item.createdBy?.name || 'Unknown',
        timestamp: item.createdAt,
        icon: 'fas fa-quote-left',
        color: 'accent'
      });
    });

    recentApplications.forEach(item => {
      activities.push({
        id: `application_${item._id}`,
        type: 'benefit',
        action: 'Benefit application submitted',
        details: `Application ${item.metadata.applicationNumber}`,
        user: item.applicant?.name || 'Unknown',
        timestamp: item.createdAt,
        icon: 'fas fa-file-alt',
        color: 'info'
      });
    });

    recentPhotos.forEach(item => {
      activities.push({
        id: `photo_${item._id}`,
        type: 'photo',
        action: 'Photo uploaded',
        details: item.title,
        user: item.uploadedBy?.name || 'Unknown',
        timestamp: item.createdAt,
        icon: 'fas fa-image',
        color: 'secondary'
      });
    });

    // Sort by timestamp and limit
    const sortedActivities = activities
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, parseInt(limit));

    res.status(200).json({
      success: true,
      count: sortedActivities.length,
      data: { activities: sortedActivities }
    });

  } catch (error) {
    console.error('Recent activity error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching recent activity',
      error: error.message
    });
  }
});

// @desc    Get system health info
// @route   GET /api/admin/dashboard/health
// @access  Private/Admin
const getSystemHealth = asyncHandler(async (req, res) => {
  try {
    const mongoose = require('mongoose');
    
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      database: {
        status: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
        name: mongoose.connection.db?.databaseName || 'unknown'
      },
      environment: process.env.NODE_ENV || 'development'
    };

    res.status(200).json({
      success: true,
      data: { health }
    });

  } catch (error) {
    console.error('System health error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching system health',
      error: error.message
    });
  }
});

// Helper function to format bytes
const formatBytes = (bytes) => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

module.exports = {
  getDashboardStats,
  getRecentActivity,
  getSystemHealth
};
