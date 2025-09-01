const express = require('express');
const router = express.Router();
const { protect, admin } = require('../middleware/auth');

const {
  getRoomAvailability,
  getAllRoomsAvailability,
  blockTimeSlot,
  unblockTimeSlot,
  updateAvailabilityForBooking
} = require('../controllers/flexibleAvailabilityController');

// @desc    Get room availability with flexible time slots
// @route   GET /api/flexible-availability/room/:roomId/date/:date
// @access  Public
router.get('/room/:roomId/date/:date', getRoomAvailability);

// @desc    Get all rooms availability for a date with flexible time slots
// @route   GET /api/flexible-availability/all-rooms/:date
// @access  Public
router.get('/all-rooms/:date', getAllRoomsAvailability);

// @desc    Block time slot for maintenance or other reasons
// @route   POST /api/flexible-availability/block-slot
// @access  Private (Admin)
router.post('/block-slot', protect, admin, blockTimeSlot);

// @desc    Unblock time slot
// @route   POST /api/flexible-availability/unblock-slot
// @access  Private (Admin)
router.post('/unblock-slot', protect, admin, unblockTimeSlot);

// @desc    Update room availability when booking is confirmed (Internal API)
// @route   POST /api/flexible-availability/update-for-booking
// @access  Internal (used by booking controllers)
router.post('/update-for-booking', updateAvailabilityForBooking);

module.exports = router;
