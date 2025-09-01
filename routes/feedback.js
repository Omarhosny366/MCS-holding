const express = require('express');
const router = express.Router();
const {
  getFeedbackForm,
  submitFeedback,
  getBenefitFeedbackAnalytics,
  getFeedbackOverview,
  getBenefitApplications,
  sendManualReminder,
  addFeedbackNote,
  getPendingReminders
} = require('../controllers/feedbackController');
const { protect, admin } = require('../middleware/auth');

// Public routes (accessible via email links) - must come first
router.get('/:token', getFeedbackForm);
router.post('/:token', submitFeedback);

// Admin routes for feedback management - apply middleware only to these
router.get('/admin/overview', protect, admin, getFeedbackOverview);
router.get('/admin/benefits/:id/analytics', protect, admin, getBenefitFeedbackAnalytics);
router.get('/admin/benefits/:id/applications', protect, admin, getBenefitApplications);

// Reminder management
router.get('/admin/reminders/pending', protect, admin, getPendingReminders);
router.post('/admin/applications/:id/reminder', protect, admin, sendManualReminder);

// Feedback notes
router.post('/admin/feedback/:id/note', protect, admin, addFeedbackNote);

module.exports = router;
