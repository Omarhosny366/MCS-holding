const Announcement = require('../models/Announcement');
const User = require('../models/User');
const notificationService = require('../services/notificationService');
const asyncHandler = require('express-async-handler');

// @desc    Get published announcements for users
// @route   GET /api/announcements
// @access  Public
const getPublicAnnouncements = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, category, priority } = req.query;
  const skip = (page - 1) * parseInt(limit);
  const user = req.user;

  try {
    const options = {
      limit: parseInt(limit),
      skip,
      category: category || null,
      priority: priority || null,
      department: user?.profile?.department || null,
      role: user?.role || null
    };

    const announcements = await Announcement.getPublished(options);
    
    const announcementsWithStatus = await Promise.all(
      announcements.map(async (announcement) => {
        const announcementObj = announcement.toObject();
        
        if (user) {
          const readStatus = announcement.readBy.find(r => r.user.equals(user.id));
          const userReaction = announcement.reactions.find(r => r.user.equals(user.id));
          
          announcementObj.userReadStatus = readStatus || null;
          announcementObj.userReaction = userReaction || null;
        }
        
        return announcementObj;
      })
    );

    const total = await Announcement.countDocuments({
      status: 'published',
      isActive: true
    });

    res.status(200).json({
      success: true,
      count: announcementsWithStatus.length,
      pagination: {
        page: parseInt(page),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      },
      data: { announcements: announcementsWithStatus }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching announcements'
    });
  }
});

// @desc    Get single announcement
// @route   GET /api/announcements/:id
// @access  Public
const getAnnouncement = asyncHandler(async (req, res) => {
  try {
    const announcement = await Announcement.findById(req.params.id)
      .populate('author', 'name profile.department profile.position')
      .populate('comments.user', 'name profile.avatar');

    if (!announcement || announcement.status !== 'published') {
      return res.status(404).json({
        success: false,
        message: 'Announcement not found'
      });
    }

    const announcementObj = announcement.toObject();
    
    if (req.user) {
      await announcement.markAsRead(req.user.id);
      const readStatus = announcement.readBy.find(r => r.user.equals(req.user.id));
      const userReaction = announcement.reactions.find(r => r.user.equals(req.user.id));
      
      announcementObj.userReadStatus = readStatus || null;
      announcementObj.userReaction = userReaction || null;
    }

    res.status(200).json({
      success: true,
      data: { announcement: announcementObj }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching announcement'
    });
  }
});

// @desc    Add reaction to announcement
// @route   POST /api/announcements/:id/reactions
// @access  Private
const addReaction = asyncHandler(async (req, res) => {
  const { type } = req.body;
  
  if (!['like', 'love', 'helpful', 'important'].includes(type)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid reaction type'
    });
  }

  const announcement = await Announcement.findById(req.params.id);
  
  if (!announcement || announcement.status !== 'published') {
    return res.status(404).json({
      success: false,
      message: 'Announcement not found'
    });
  }

  await announcement.addReaction(req.user.id, type);
  
  res.status(200).json({
    success: true,
    message: 'Reaction added successfully',
    data: { reactionCounts: announcement.reactionCounts }
  });
});

// ADMIN ENDPOINTS

// @desc    Create new announcement
// @route   POST /api/admin/announcements
// @access  Private/Admin
const createAnnouncement = asyncHandler(async (req, res) => {
  const { title, content, category, priority, targetAudience, tags } = req.body;

  const announcement = await Announcement.create({
    title,
    content,
    category: category || 'general',
    priority: priority || 'normal',
    author: req.user.id,
    targetAudience: targetAudience || { allUsers: true, roles: ['all'] },
    tags: tags || [],
    status: 'published'
  });

  await announcement.populate('author', 'name profile.department');

  // Send notifications if announcement is published
  if (announcement.status === 'published') {
    try {
      await notificationService.createAnnouncementNotification(announcement, true);
      console.log('✅ Announcement notifications sent');
    } catch (error) {
      console.error('❌ Failed to send announcement notifications:', error);
    }
  }

  res.status(201).json({
    success: true,
    message: 'Announcement created successfully',
    data: { announcement }
  });
});

// @desc    Get all announcements (admin)
// @route   GET /api/admin/announcements
// @access  Private/Admin
const getAdminAnnouncements = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, status, search } = req.query;
  const skip = (page - 1) * parseInt(limit);
  
  const query = {};
  if (status) query.status = status;
  if (search) {
    query.$or = [
      { title: { $regex: search, $options: 'i' } },
      { content: { $regex: search, $options: 'i' } }
    ];
  }

  const announcements = await Announcement.find(query)
    .populate('author', 'name profile.department')
    .sort({ createdAt: -1 })
    .limit(parseInt(limit))
    .skip(skip);

  const total = await Announcement.countDocuments(query);

  res.status(200).json({
    success: true,
    count: announcements.length,
    pagination: { page: parseInt(page), total },
    data: { announcements }
  });
});

// @desc    Update announcement
// @route   PUT /api/admin/announcements/:id
// @access  Private/Admin
const updateAnnouncement = asyncHandler(async (req, res) => {
  const announcement = await Announcement.findByIdAndUpdate(
    req.params.id,
    req.body,
    { new: true, runValidators: true }
  ).populate('author', 'name profile.department');

  if (!announcement) {
    return res.status(404).json({
      success: false,
      message: 'Announcement not found'
    });
  }

  res.status(200).json({
    success: true,
    message: 'Announcement updated successfully',
    data: { announcement }
  });
});

// @desc    Delete announcement
// @route   DELETE /api/admin/announcements/:id
// @access  Private/Admin
const deleteAnnouncement = asyncHandler(async (req, res) => {
  const announcement = await Announcement.findById(req.params.id);
  
  if (!announcement) {
    return res.status(404).json({
      success: false,
      message: 'Announcement not found'
    });
  }

  await Announcement.findByIdAndDelete(req.params.id);

  res.status(200).json({
    success: true,
    message: 'Announcement deleted successfully'
  });
});

module.exports = {
  getPublicAnnouncements,
  getAnnouncement,
  addReaction,
  createAnnouncement,
  getAdminAnnouncements,
  updateAnnouncement,
  deleteAnnouncement
};