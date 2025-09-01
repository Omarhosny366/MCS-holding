const Booking = require('../models/Booking');
const MeetingRoom = require('../models/MeetingRoom');
const User = require('../models/User');
const EmailLog = require('../models/EmailLog');
const moment = require('moment-timezone');
const mongoose = require('mongoose');
const asyncHandler = require('express-async-handler');

// Import email service with ICS support
let emailService;
try {
  const NewEmailService = require('../services/newEmailService');
  emailService = new NewEmailService();
} catch (error) {
  console.warn('New email service not found, using basic email service');
  emailService = require('../services/emailService');
}

// Import real-time availability service
const roomAvailabilityService = require('../services/roomAvailabilityService');

// Set timezone to Africa/Cairo as specified
const TIMEZONE = 'Africa/Cairo';

// Utility function to get Cairo timezone date
const getCairoDate = (date) => {
  return moment.tz(date, TIMEZONE);
};

// @desc    Get all active rooms
// @route   GET /api/rooms
// @access  Public
const getRooms = asyncHandler(async (req, res) => {
  try {
    console.log('🏢 Getting rooms with availability flags from /api/rooms endpoint');
    
    const rooms = await MeetingRoom.find({ 
      status: 'active', 
      'availability.isActive': true 
    })
      .select('name description capacity location amenities equipment isAvailable availabilityStatus currentBooking nextAvailableAt availability priority')
      .sort({ priority: -1, capacity: 1 });
    
    console.log(`📋 Found ${rooms.length} active rooms with flags`);
    
    const formattedRooms = rooms.map(room => {
      console.log(`   🏢 ${room.name}: ${room.isAvailable ? '✅ Available' : '❌ Unavailable'} (${room.availabilityStatus})`);
      
      return {
        id: room._id,
        name: room.name,
        description: room.description,
        capacity: room.capacity,
        location: room.location,
        
        // ✅ ALWAYS INCLUDE AVAILABILITY FLAGS
        available: room.isAvailable,
        isAvailable: room.isAvailable,
        availabilityStatus: room.availabilityStatus,
        currentBooking: room.currentBooking,
        nextAvailableAt: room.nextAvailableAt,
        
        amenities: (room.amenities || []).map(amenity => ({
          name: amenity.name,
          description: amenity.description,
          isAvailable: amenity.isAvailable
        })),
        equipment: room.equipment || [],
        priority: room.priority
      };
    });
    
    console.log(`✅ Returning ${formattedRooms.length} rooms with availability flags`);
    
    res.json({
      success: true,
      data: formattedRooms
    });
    
  } catch (error) {
    console.error('❌ Error getting rooms:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching rooms',
      error: error.message
    });
  }
});

// @desc    Check room availability and lock it for booking
// @route   POST /api/bookings/check-availability
// @access  Private
const checkAndLockAvailability = asyncHandler(async (req, res) => {
  try {
    const { roomId, date, timeSlot, durationMinutes } = req.body;

    // Validate required fields
    if (!roomId || !date || !timeSlot || !durationMinutes) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: roomId, date, timeSlot, durationMinutes'
      });
    }

    // Validate duration
    if (![30, 60, 90, 120].includes(durationMinutes)) {
      return res.status(400).json({
        success: false,
        message: 'Duration must be 30, 60, 90, or 120 minutes'
      });
    }

    // Parse date
    const bookingDate = new Date(date);
    if (isNaN(bookingDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date format'
      });
    }

    // Validate timeSlot format (HH:mm)
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (!timeRegex.test(timeSlot)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid time slot format. Use HH:MM format'
      });
    }

    console.log(`🔍 Checking availability for room ${roomId} at ${timeSlot} on ${date} (${durationMinutes}min)`);

    // Check and lock availability
    const result = await roomAvailabilityService.checkAndLockAvailability(
      roomId,
      bookingDate,
      timeSlot,
      durationMinutes
    );

    if (result.available) {
      res.status(200).json({
        success: true,
        message: 'Room is available and locked for booking',
        data: {
          available: true,
          lockId: result.lockId,
          expiresAt: result.expiresAt,
          lockDurationMinutes: 5 // Lock expires in 5 minutes
        }
      });
    } else {
      res.status(409).json({
        success: false,
        code: 'ROOM_UNAVAILABLE',
        message: result.reason,
        data: {
          available: false,
          reason: result.reason,
          conflictingBooking: result.conflictingBooking
        }
      });
    }

  } catch (error) {
    console.error('❌ Error checking availability:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking room availability',
      error: error.message
    });
  }
});

// @desc    Get room availability for a specific day
// @route   GET /api/bookings/room-day-availability/:roomId/:date
// @access  Public
const getRoomDayAvailability = asyncHandler(async (req, res) => {
  try {
    const { roomId, date } = req.params;

    if (!roomId || !date) {
      return res.status(400).json({
        success: false,
        message: 'Room ID and date are required'
      });
    }

    const bookingDate = new Date(date);
    if (isNaN(bookingDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date format'
      });
    }

    console.log(`📅 Getting day availability for room ${roomId} on ${date}`);

    const availability = await roomAvailabilityService.getRoomDayAvailability(roomId, bookingDate);

    res.status(200).json({
      success: true,
      message: 'Room day availability retrieved successfully',
      data: {
        roomId,
        date,
        timeSlots: availability
      }
    });

  } catch (error) {
    console.error('❌ Error getting room day availability:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting room availability',
      error: error.message
    });
  }
});

// @desc    Release a room lock
// @route   POST /api/bookings/release-lock
// @access  Private
const releaseLock = asyncHandler(async (req, res) => {
  try {
    const { roomId, lockId } = req.body;

    if (!roomId || !lockId) {
      return res.status(400).json({
        success: false,
        message: 'Room ID and lock ID are required'
      });
    }

    console.log(`🔓 Releasing lock ${lockId} for room ${roomId}`);

    const result = await roomAvailabilityService.releaseLock(roomId, lockId);

    res.status(200).json({
      success: result.success,
      message: result.message
    });

  } catch (error) {
    console.error('❌ Error releasing lock:', error);
    res.status(500).json({
      success: false,
      message: 'Error releasing lock',
      error: error.message
    });
  }
});

// @desc    Create a new booking with real-time availability checking
// @route   POST /api/bookings
// @access  Private
const createBooking = asyncHandler(async (req, res) => {
  const session = await mongoose.startSession();
  
  try {
    await session.withTransaction(async () => {
      const { 
        roomId, 
        title, 
        organizerUserId, 
        inviteeUserIds = [], 
        start, 
        durationMinutes,
        lockId // Required: the lock ID from checkAndLockAvailability
      } = req.body;
      
      // Validate required fields
      if (!roomId || !title || !organizerUserId || !start || !durationMinutes || !lockId) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields: roomId, title, organizerUserId, start, durationMinutes, lockId'
        });
      }
      
      // Validate duration
      if (![30, 60, 90, 120].includes(durationMinutes)) {
        return res.status(400).json({
          success: false,
          message: 'Duration must be 30, 60, 90, or 120 minutes'
        });
      }
      
      // Parse and validate start time
      const startTime = getCairoDate(start);
      if (!startTime.isValid()) {
        return res.status(400).json({
          success: false,
          message: 'Invalid start time format. Use ISO 8601 format'
        });
      }
      
      // Validate start time is on 30-minute boundary
      if (startTime.minutes() % 30 !== 0) {
        return res.status(400).json({
          success: false,
          message: 'Start time must be on a 30-minute boundary'
        });
      }
      
      // Calculate end time
      const endTime = startTime.clone().add(durationMinutes, 'minutes');
      
      // Validate no midnight crossing
      if (startTime.format('YYYY-MM-DD') !== endTime.format('YYYY-MM-DD')) {
        return res.status(400).json({
          success: false,
          message: 'Bookings cannot cross midnight'
        });
      }
      
      // Validate not in the past
      const now = getCairoDate();
      if (startTime.isBefore(now)) {
        return res.status(400).json({
          success: false,
          message: 'Cannot book in the past'
        });
      }
      
      // Check if date is weekend (Friday = 5, Saturday = 6 for Middle East)
      if (startTime.day() === 5 || startTime.day() === 6) {
        return res.status(400).json({
          success: false,
          message: 'Bookings are not available on weekends (Friday and Saturday)'
        });
      }
      
      // Validate room exists and is active
      const room = await MeetingRoom.findOne({ 
        _id: roomId, 
        status: 'active', 
        'availability.isActive': true 
      }).session(session);
      if (!room) {
        return res.status(404).json({
          success: false,
          message: 'Room not found or not active'
        });
      }
      
      // Validate organizer exists
      const organizer = await User.findById(organizerUserId).session(session);
      if (!organizer) {
        return res.status(404).json({
          success: false,
          message: 'Organizer user not found'
        });
      }
      
      // Validate invitees exist (if provided)
      let invitees = [];
      if (inviteeUserIds.length > 0) {
        invitees = await User.find({
          _id: { $in: inviteeUserIds }
        }).session(session);
        
        if (invitees.length !== inviteeUserIds.length) {
          return res.status(400).json({
            success: false,
            message: 'One or more invitee users not found'
          });
        }
      }
      
      // CRITICAL: Verify the lock is still valid for this booking attempt
      const lockStatus = await roomAvailabilityService.getLockStatus(
        roomId, 
        startTime.toDate(),
        startTime.format('HH:mm')
      );
      
      if (!lockStatus.isLocked || lockStatus.lockedBy !== lockId) {
        console.log(`❌ Lock verification failed: ${lockStatus.reason}`);
        
        return res.status(409).json({
          success: false,
          code: 'LOCK_EXPIRED',
          message: `Booking lock has expired or is invalid. Please check availability again.`,
          lockStatus: lockStatus
        });
      }
      
      console.log(`✅ Lock verified successfully for booking attempt ${lockId}`);
      
      // SECONDARY: Double-check for conflicts as a safety measure (should not happen with proper locking)
      const conflicts = await Booking.find({
        roomId: roomId,
        status: 'confirmed',
        $or: [
          {
            start: { $lt: endTime.toDate() },
            end: { $gt: startTime.toDate() }
          }
        ]
      }).session(session);
      
      if (conflicts.length > 0) {
        const conflictingBooking = conflicts[0];
        console.error(`🚨 CRITICAL: Conflict detected despite valid lock - this should not happen!`);
        console.error(`Conflicting booking: ${conflictingBooking.title} (${getCairoDate(conflictingBooking.start).format('HH:mm')}-${getCairoDate(conflictingBooking.end).format('HH:mm')})`);
        
        // Release the lock since there's a conflict
        await roomAvailabilityService.releaseLock(roomId, lockId);
        
        return res.status(409).json({
          success: false,
          code: 'TIME_CONFLICT',
          message: `Room ${room.name} is not available from ${startTime.format('HH:mm')} to ${endTime.format('HH:mm')}. A conflict was detected.`,
          conflictingBooking: {
            id: conflictingBooking._id,
            title: conflictingBooking.title,
            start: conflictingBooking.start,
            end: conflictingBooking.end
          }
        });
      }
      
      // Create the booking
      const booking = new Booking({
        roomId,
        title,
        organizerUserId,
        inviteeUserIds,
        start: startTime.toDate(),
        end: endTime.toDate(),
        durationMinutes,
        status: 'confirmed'
      });
      
      await booking.save({ session });
      
      // CRITICAL: Confirm booking and update room availability immediately
      try {
        await roomAvailabilityService.confirmBookingAndUpdateAvailability(
          roomId,
          startTime.toDate(),
          startTime.format('HH:mm'),
          durationMinutes,
          lockId
        );
        console.log(`✅ Room availability updated and lock released for booking ${booking._id}`);
      } catch (availabilityError) {
        console.error('❌ Failed to update room availability:', availabilityError);
        // This is critical - if we can't update availability, we should fail the booking
        throw new Error(`Failed to update room availability: ${availabilityError.message}`);
      }
      
      // Populate for response and email
      await booking.populate([
        { path: 'roomId', select: 'name location' },
        { path: 'organizerUserId', select: 'name email' },
        { path: 'inviteeUserIds', select: 'name email' }
      ]);
      
      // Send emails after successful booking (outside transaction to avoid blocking)
      setImmediate(async () => {
        try {
          await emailService.sendBookingConfirmation(booking);
          console.log('✅ Booking confirmation emails sent');
        } catch (emailError) {
          console.error('❌ Failed to send confirmation emails:', emailError);
        }
      });
      
      // Return success response
      res.status(201).json({
        success: true,
        message: 'Booking created successfully',
        data: {
          id: booking._id,
          roomId: booking.roomId._id,
          title: booking.title,
          start: startTime.toISOString(),
          end: endTime.toISOString(),
          durationMinutes: booking.durationMinutes,
          status: booking.status,
          room: {
            id: booking.roomId._id,
            name: booking.roomId.name,
            location: booking.roomId.location
          },
          organizer: {
            id: booking.organizerUserId._id,
            name: booking.organizerUserId.name,
            email: booking.organizerUserId.email
          },
          invitees: booking.inviteeUserIds.map(invitee => ({
            id: invitee._id,
            name: invitee.name,
            email: invitee.email
          }))
        }
      });
    });
    
  } catch (error) {
    console.error('Error creating booking:', error);
    
    // CRITICAL: Release lock if booking fails
    const { roomId, lockId } = req.body;
    if (roomId && lockId) {
      try {
        await roomAvailabilityService.releaseLock(roomId, lockId);
        console.log(`🔓 Lock ${lockId} released due to booking failure`);
      } catch (lockError) {
        console.error('❌ Failed to release lock after booking failure:', lockError);
        // Don't fail the error response because of lock release failure
      }
    }
    
    // Check if it's a validation error
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: Object.values(error.errors).map(e => e.message)
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Error creating booking',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    await session.endSession();
  }
});

// @desc    Get user's bookings
// @route   GET /api/bookings/my
// @access  Private
const getUserBookings = asyncHandler(async (req, res) => {
  try {
    const userId = req.user._id;
    
    const bookings = await Booking.find({
      $or: [
        { organizerUserId: userId },
        { inviteeUserIds: userId }
      ],
      status: 'confirmed'
    })
    .populate('roomId', 'name location')
    .populate('organizerUserId', 'name email')
    .populate('inviteeUserIds', 'name email')
    .sort({ start: 1 });
    
    res.json({
      success: true,
      data: bookings
    });
    
  } catch (error) {
    console.error('Error getting user bookings:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user bookings'
    });
  }
});

// @desc    Cancel a booking
// @route   DELETE /api/bookings/:id
// @access  Private (organizer only)
const cancelBooking = asyncHandler(async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;
    
    const booking = await Booking.findById(id)
      .populate('roomId', 'name location')
      .populate('organizerUserId', 'name email')
      .populate('inviteeUserIds', 'name email');
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }
    
    // Check if user is the organizer
    if (booking.organizerUserId._id.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the organizer can cancel this booking'
      });
    }
    
    // Check if booking is in the past
    const now = getCairoDate();
    if (getCairoDate(booking.start).isBefore(now)) {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel past bookings'
      });
    }
    
    // Update status to cancelled
    booking.status = 'cancelled';
    await booking.save();
    
    // Send cancellation emails
    setImmediate(async () => {
      try {
        await emailService.sendBookingCancellation(booking);
        console.log('✅ Booking cancellation emails sent');
      } catch (emailError) {
        console.error('❌ Failed to send cancellation emails:', emailError);
      }
    });
    
    res.json({
      success: true,
      message: 'Booking cancelled successfully',
      data: booking
    });
    
  } catch (error) {
    console.error('Error cancelling booking:', error);
    res.status(500).json({
      success: false,
      message: 'Error cancelling booking'
    });
  }
});

module.exports = {
  getRooms,
  checkAndLockAvailability,
  getRoomDayAvailability,
  releaseLock,
  createBooking,
  getUserBookings,
  cancelBooking
};
