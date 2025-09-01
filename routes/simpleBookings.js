const express = require('express');
const { 
  getAvailableRooms,
  getRoomAvailability,
  createSimpleBooking,
  getAllRoomsAvailability,
  testEmail
} = require('../controllers/simpleBookingController');

const { protect, optionalAuth } = require('../middleware/auth');
const router = express.Router();

// Public availability routes (no auth required for checking availability)
router.get('/available-rooms', getAvailableRooms);
router.get('/room-availability/:roomId/:date', getRoomAvailability);
router.get('/all-rooms-availability/:date', getAllRoomsAvailability);

// Protected booking routes (require authentication)
router.post('/create', protect, createSimpleBooking);
router.post('/test-email', protect, testEmail);

module.exports = router;
