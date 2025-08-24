const express = require('express');
const {
  getPublicAnnouncements,
  getAnnouncement,
  addReaction,
  createAnnouncement,
  getAdminAnnouncements,
  updateAnnouncement,
  deleteAnnouncement
} = require('../controllers/announcementController');

const { protect, admin, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Public/User routes
router.get('/', optionalAuth, getPublicAnnouncements);
router.get('/:id', optionalAuth, getAnnouncement);

// Protected user routes
router.post('/:id/reactions', protect, addReaction);

// Admin routes (CRUD operations)
router.post('/', protect, admin, createAnnouncement); // POST /api/announcements
router.put('/:id', protect, admin, updateAnnouncement); // PUT /api/announcements/:id
router.delete('/:id', protect, admin, deleteAnnouncement); // DELETE /api/announcements/:id

// Additional admin routes
router.get('/admin/list', protect, admin, getAdminAnnouncements);

module.exports = router;