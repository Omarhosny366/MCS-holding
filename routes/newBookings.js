const express = require('express');
const { 
  getRooms, 
  checkAndLockAvailability,
  getRoomDayAvailability,
  releaseLock,
  createBooking, 
  getUserBookings, 
  cancelBooking 
} = require('../controllers/newBookingController');
const { 
  getAvailableDates, 
  getAvailableSlots, 
  getAvailableDurations,
  getAvailableRooms 
} = require('../controllers/availabilityController');
const {
  searchUsers,
  getDepartments,
  getUsersByDepartment
} = require('../controllers/userSearchController');

const { protect, optionalAuth } = require('../middleware/auth');
const router = express.Router();

// Availability routes - Public access
router.get('/availability/dates', getAvailableDates);
router.get('/availability/slots', getAvailableSlots);
router.get('/availability/durations', getAvailableDurations);
router.get('/availability/rooms', getAvailableRooms);

// Room routes - Public access
router.get('/rooms', getRooms);

// User search routes - Use optional auth to allow both authenticated and public access
router.get('/users/search', optionalAuth, searchUsers);
router.get('/departments/list', optionalAuth, getDepartments);
router.get('/users/by-department/:department', optionalAuth, getUsersByDepartment);

// Debug routes removed for security - issue resolved

// Real-time availability routes - Require authentication
router.post('/bookings/check-availability', protect, checkAndLockAvailability);
router.get('/bookings/room-day-availability/:roomId/:date', getRoomDayAvailability);
router.post('/bookings/release-lock', protect, releaseLock);

// Booking routes - Require authentication  
router.post('/bookings', protect, createBooking);
router.get('/bookings/my', protect, getUserBookings);
router.delete('/bookings/:id', protect, cancelBooking);

module.exports = router;
