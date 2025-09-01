const express = require('express');
const {
  createBooking,
  getBookings,
  getUserBookings,
  cancelBooking,
  getBooking,
  getMeetingRooms,
  updateBooking,
  adminDeleteBooking,
  getBookingStats,
  searchInvitees,
  getSuggestedAttendees
} = require('../controllers/bookingController');

const { protect, admin, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Public routes
router.get('/rooms', getMeetingRooms); // Get all meeting rooms
router.post('/', optionalAuth, createBooking); // Create booking (optionally authenticated)

// Test route
router.get('/test-search', (req, res) => {
  res.json({ success: true, message: 'Test route works' });
});

// User search routes for invitations (must come before /:id route)
router.get('/search-invitees', searchInvitees); // Search users for invitations (public for booking form)
router.get('/suggested-attendees/:department', protect, getSuggestedAttendees); // Get suggested attendees by department

// Dynamic routes (must come after specific routes)
router.get('/:id', getBooking); // Get booking details
router.delete('/:id', cancelBooking); // Cancel booking

// Private routes
router.get('/', protect, admin, getBookings); // Get all bookings (admin only)
router.get('/my', protect, getUserBookings); // Get user's bookings

// Admin routes
router.get('/admin/stats', protect, admin, getBookingStats); // Get booking statistics
router.put('/:id', protect, admin, updateBooking); // Update booking (admin only)
router.delete('/:id/admin', protect, admin, adminDeleteBooking); // Force delete booking (admin only)

module.exports = router;
