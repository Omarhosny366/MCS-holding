const express = require('express');
const {
  getAvailableRooms,
  getAvailableSlots,
  createBooking,
  searchUsers
} = require('../controllers/progressiveBookingController');

const router = express.Router();

// @desc    Get available rooms for a specific date
// @route   GET /api/progressive-booking/available-rooms
// @access  Public
router.get('/available-rooms', getAvailableRooms);

// @desc    Get available time slots for a specific room on a specific date
// @route   GET /api/progressive-booking/available-slots
// @access  Public
router.get('/available-slots', getAvailableSlots);

// @desc    Create booking with progressive flow
// @route   POST /api/progressive-booking/create-booking
// @access  Public
router.post('/create-booking', createBooking);

// @desc    Search users for booking invitations
// @route   GET /api/progressive-booking/search-users
// @access  Public
router.get('/search-users', searchUsers);

module.exports = router;
