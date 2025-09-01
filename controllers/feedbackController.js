const BenefitFeedback = require('../models/BenefitFeedback');
const BenefitApplication = require('../models/BenefitApplication');
const Benefit = require('../models/Benefit');
const reminderService = require('../services/reminderService');
const asyncHandler = require('express-async-handler');

// @desc    Get feedback form by token
// @route   GET /api/feedback/:token
// @access  Public
const getFeedbackForm = asyncHandler(async (req, res) => {
  const { token } = req.params;

  try {
    const feedback = await BenefitFeedback.findOne({
      'responseMetadata.responseToken': token
    })
    .populate('benefit', 'title category description')
    .populate('benefitApplication', 'metadata.applicationNumber createdAt')
    .populate('applicant', 'name');

    if (!feedback) {
      return res.status(404).json({
        success: false,
        message: 'Feedback form not found'
      });
    }

    // Check if token is valid
    if (!feedback.verifyToken(token)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired feedback token'
      });
    }

    res.status(200).json({
      success: true,
      data: {
        feedbackId: feedback._id,
        benefit: feedback.benefit,
        application: feedback.benefitApplication,
        applicant: feedback.applicant,
        isExpired: feedback.isTokenExpired,
        daysRemaining: Math.ceil((feedback.responseMetadata.tokenExpiresAt - new Date()) / (1000 * 60 * 60 * 24))
      }
    });
  } catch (error) {
    console.error('Error fetching feedback form:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching feedback form'
    });
  }
});

// @desc    Submit feedback
// @route   POST /api/feedback/:token
// @access  Public
const submitFeedback = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const { 
    actuallyApplied, 
    rating, 
    comments, 
    processSatisfaction,
    wouldRecommend,
    applicationDifficulty 
  } = req.body;

  try {
    const feedback = await BenefitFeedback.findOne({
      'responseMetadata.responseToken': token
    });

    if (!feedback) {
      return res.status(404).json({
        success: false,
        message: 'Feedback form not found'
      });
    }

    // Check if token is valid
    if (!feedback.verifyToken(token)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired feedback token'
      });
    }

    // Validate required fields
    if (actuallyApplied === undefined || !rating) {
      return res.status(400).json({
        success: false,
        message: 'actuallyApplied and rating are required fields'
      });
    }

    // Update feedback data
    feedback.feedbackData = {
      actuallyApplied: Boolean(actuallyApplied),
      rating: parseInt(rating),
      comments: comments?.trim() || '',
      processSatisfaction: processSatisfaction ? parseInt(processSatisfaction) : null,
      wouldRecommend: wouldRecommend !== undefined ? Boolean(wouldRecommend) : null,
      applicationDifficulty: applicationDifficulty || null
    };

    // Add response metadata
    feedback.responseMetadata.respondedAt = new Date();
    feedback.responseMetadata.responseMethod = 'email_link';
    feedback.responseMetadata.ipAddress = req.ip;
    feedback.responseMetadata.userAgent = req.get('User-Agent');

    // Mark token as used and complete
    await feedback.useToken();

    res.status(200).json({
      success: true,
      message: 'Feedback submitted successfully',
      data: { feedback }
    });
  } catch (error) {
    console.error('Error submitting feedback:', error);
    res.status(500).json({
      success: false,
      message: 'Error submitting feedback'
    });
  }
});

// @desc    Get benefit feedback analytics
// @route   GET /api/admin/benefits/:id/feedback
// @access  Private (Admin)
const getBenefitFeedbackAnalytics = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { page = 1, limit = 20, status = null } = req.query;
  const skip = (page - 1) * parseInt(limit);

  try {
    // Get feedback statistics
    const stats = await BenefitFeedback.getFeedbackStatistics({ benefitId: id });
    
    // Get individual feedback responses
    const feedback = await BenefitFeedback.getFeedbackByBenefit(id, {
      limit: parseInt(limit),
      skip,
      status
    });

    // Get total count for pagination
    const total = await BenefitFeedback.countDocuments({
      benefit: id,
      ...(status && { status })
    });

    res.status(200).json({
      success: true,
      data: {
        statistics: stats[0] || {},
        feedback,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / parseInt(limit)),
          totalItems: total,
          itemsPerPage: parseInt(limit)
        }
      }
    });
  } catch (error) {
    console.error('Error fetching benefit feedback analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching feedback analytics'
    });
  }
});

// @desc    Get all benefits feedback overview
// @route   GET /api/admin/feedback/overview
// @access  Private (Admin)
const getFeedbackOverview = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;

  try {
    const filters = {};
    if (startDate && endDate) {
      filters.startDate = new Date(startDate);
      filters.endDate = new Date(endDate);
    }

    const overview = await BenefitFeedback.getFeedbackStatistics(filters);
    const reminderStats = await reminderService.getReminderStatistics(filters);

    res.status(200).json({
      success: true,
      data: {
        feedbackOverview: overview,
        reminderStatistics: reminderStats
      }
    });
  } catch (error) {
    console.error('Error fetching feedback overview:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching feedback overview'
    });
  }
});

// @desc    Get benefit applications with feedback status
// @route   GET /api/admin/benefits/:id/applications
// @access  Private (Admin)
const getBenefitApplications = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { page = 1, limit = 20, status = null } = req.query;
  const skip = (page - 1) * parseInt(limit);

  try {
    const query = { benefit: id };
    if (status) query.status = status;

    const applications = await BenefitApplication.find(query)
      .populate('applicant', 'name profile.department profile.position')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(skip);

    // Get feedback status for each application
    const applicationsWithFeedback = await Promise.all(
      applications.map(async (app) => {
        const feedback = await BenefitFeedback.findOne({
          benefitApplication: app._id
        });

        return {
          ...app.toObject(),
          feedbackStatus: feedback ? {
            status: feedback.status,
            responded: feedback.status === 'completed',
            respondedAt: feedback.responseMetadata.respondedAt,
            rating: feedback.feedbackData?.rating || null,
            actuallyApplied: feedback.feedbackData?.actuallyApplied || false
          } : null
        };
      })
    );

    const total = await BenefitApplication.countDocuments(query);

    res.status(200).json({
      success: true,
      data: {
        applications: applicationsWithFeedback,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / parseInt(limit)),
          totalItems: total,
          itemsPerPage: parseInt(limit)
        }
      }
    });
  } catch (error) {
    console.error('Error fetching benefit applications:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching applications'
    });
  }
});

// @desc    Send manual reminder
// @route   POST /api/admin/applications/:id/reminder
// @access  Private (Admin)
const sendManualReminder = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason = 'Manual admin reminder' } = req.body;

  try {
    const success = await reminderService.sendManualReminder(id, req.user._id, reason);

    if (success) {
      res.status(200).json({
        success: true,
        message: 'Reminder sent successfully'
      });
    } else {
      res.status(500).json({
        success: false,
        message: 'Failed to send reminder'
      });
    }
  } catch (error) {
    console.error('Error sending manual reminder:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending reminder: ' + error.message
    });
  }
});

// @desc    Add admin note to feedback
// @route   POST /api/admin/feedback/:id/note
// @access  Private (Admin)
const addFeedbackNote = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { note } = req.body;

  try {
    if (!note?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Note content is required'
      });
    }

    const feedback = await BenefitFeedback.findById(id);
    if (!feedback) {
      return res.status(404).json({
        success: false,
        message: 'Feedback not found'
      });
    }

    await feedback.addAdminNote(note.trim(), req.user._id);

    res.status(200).json({
      success: true,
      message: 'Note added successfully'
    });
  } catch (error) {
    console.error('Error adding feedback note:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding note'
    });
  }
});

// @desc    Get pending reminders
// @route   GET /api/admin/reminders/pending
// @access  Private (Admin)
const getPendingReminders = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const skip = (page - 1) * parseInt(limit);

  try {
    const pendingReminders = await reminderService.getPendingReminders({
      limit: parseInt(limit),
      skip
    });

    const total = await BenefitApplication.countDocuments({
      'reminderTracking.reminderScheduled': true,
      'reminderTracking.reminderSentAt': null
    });

    res.status(200).json({
      success: true,
      data: {
        reminders: pendingReminders,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / parseInt(limit)),
          totalItems: total,
          itemsPerPage: parseInt(limit)
        }
      }
    });
  } catch (error) {
    console.error('Error fetching pending reminders:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching pending reminders'
    });
  }
});

module.exports = {
  getFeedbackForm,
  submitFeedback,
  getBenefitFeedbackAnalytics,
  getFeedbackOverview,
  getBenefitApplications,
  sendManualReminder,
  addFeedbackNote,
  getPendingReminders
};
