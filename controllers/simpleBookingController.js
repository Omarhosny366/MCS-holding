const mongoose = require('mongoose');
const asyncHandler = require('express-async-handler');
const Booking = require('../models/Booking');
const MeetingRoom = require('../models/MeetingRoom');
const User = require('../models/User');
const simpleAvailabilityService = require('../services/simpleAvailabilityService');
const simpleEmailService = require('../services/simpleEmailService');

// @desc    Get available rooms for a date and time
// @route   GET /api/simple-bookings/available-rooms?date=2024-01-15&timeSlot=10:00&duration=60
// @access  Public
const getAvailableRooms = asyncHandler(async (req, res) => {
  try {
    const { date, timeSlot, duration = 60 } = req.query;

    if (!date || !timeSlot) {
      return res.status(400).json({
        success: false,
        message: 'Date and timeSlot are required'
      });
    }

    console.log(`🔍 Getting available rooms for ${date} at ${timeSlot} (${duration}min)`);

    // Use flexible availability system to get available rooms
    const dateObj = new Date(date);
    const startDateTime = new Date(`${date}T${timeSlot}:00`);
    
    // Get all active rooms with availability flags
    const allRooms = await MeetingRoom.find({
      'availability.isActive': true,
      status: 'active'
    }).select('name description capacity location amenities equipment isAvailable availabilityStatus currentBooking nextAvailableAt availability priority')
      .sort({ priority: -1, capacity: 1 });
    
    console.log(`📋 Found ${allRooms.length} active rooms, filtering for ${timeSlot}...`);
    
    const availableRooms = allRooms.filter(room => {
      // Check both base availability and specific time availability
      const baseAvailable = room.isAvailable;
      const timeAvailable = room.isAvailableAt(startDateTime, parseInt(duration));
      const finalAvailable = baseAvailable && timeAvailable;
      
      console.log(`   🏢 ${room.name}: base=${baseAvailable}, time=${timeAvailable}, final=${finalAvailable}`);
      return finalAvailable;
    }).map(room => ({
      id: room._id,
      name: room.name,
      description: room.description,
      location: room.location,
      capacity: room.capacity,
      
      // ✅ ALWAYS INCLUDE AVAILABILITY FLAGS
      available: true, // Already filtered for available rooms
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
    }));

    res.status(200).json({
      success: true,
      message: 'Available rooms retrieved successfully',
      data: {
        date,
        timeSlot,
        duration: parseInt(duration),
        rooms: availableRooms,
        availableCount: availableRooms.filter(r => r.available).length,
        totalCount: availableRooms.length
      }
    });

  } catch (error) {
    console.error('❌ Error getting available rooms:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting available rooms',
      error: error.message
    });
  }
});

// @desc    Get room availability for a specific day
// @route   GET /api/simple-bookings/room-availability/:roomId/:date
// @access  Public
const getRoomAvailability = asyncHandler(async (req, res) => {
  try {
    const { roomId, date } = req.params;

    if (!roomId || !date) {
      return res.status(400).json({
        success: false,
        message: 'Room ID and date are required'
      });
    }

    console.log(`📅 Getting availability for room ${roomId} on ${date}`);

    // Get room info
    const room = await MeetingRoom.findById(roomId);
    if (!room) {
      return res.status(404).json({
        success: false,
        message: 'Room not found'
      });
    }

    // Use flexible availability system to get room day availability
    const dateObj = new Date(date);
    const availableSlots = await room.getAvailableSlots(dateObj);
    
    // Convert to the expected format
    const availability = availableSlots.map(slot => ({
      time: slot.start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
      endTime: slot.end.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
      available: slot.available,
      reason: slot.reason,
      timeRange: slot.timeRange,
      bookingId: slot.bookingId
    }));

    res.status(200).json({
      success: true,
      message: 'Room availability retrieved successfully',
      data: {
        room: {
          id: room._id,
          name: room.name,
          location: room.location,
          capacity: room.capacity
        },
        date,
        timeSlots: availability,
        availableSlotsCount: availability.filter(slot => slot.available).length,
        totalSlotsCount: availability.length
      }
    });

  } catch (error) {
    console.error('❌ Error getting room availability:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting room availability',
      error: error.message
    });
  }
});

// @desc    Create a new booking (simple version)
// @route   POST /api/simple-bookings/create
// @access  Private
const createSimpleBooking = asyncHandler(async (req, res) => {
  try {
    const {
      roomId,
      title,
      organizerUserId,
      inviteeUserIds = [],
      date,
      timeSlot,
      durationMinutes = 60
    } = req.body;

    console.log(`📝 Creating simple booking: ${title}`);
    console.log(`   Room: ${roomId}, Date: ${date}, Time: ${timeSlot}, Duration: ${durationMinutes}min`);

    // Validate required fields
    if (!roomId || !title || !organizerUserId || !date || !timeSlot) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: roomId, title, organizerUserId, date, timeSlot'
      });
    }

    // Validate duration
    if (![30, 60, 90, 120].includes(durationMinutes)) {
      return res.status(400).json({
        success: false,
        message: 'Duration must be 30, 60, 90, or 120 minutes'
      });
    }

    // Check if room exists and is active
    const room = await MeetingRoom.findById(roomId);
    if (!room) {
      return res.status(404).json({
        success: false,
        message: 'Room not found'
      });
    }

    if (!room.availability?.isActive || room.status !== 'active') {
      return res.status(404).json({
        success: false,
        message: 'Room is not available for booking',
        details: {
          isActive: room.availability?.isActive,
          status: room.status
        }
      });
    }

    // Check if organizer exists
    const organizer = await User.findById(organizerUserId);
    if (!organizer) {
      return res.status(404).json({
        success: false,
        message: 'Organizer not found'
      });
    }

    // CRITICAL: Check availability using flexible room system
    console.log('🔒 Final availability check before booking...');
    const startDateTime = new Date(`${date}T${timeSlot}:00`);
    const isAvailable = room.isAvailableAt(startDateTime, durationMinutes);

    if (!isAvailable) {
      return res.status(409).json({
        success: false,
        code: 'ROOM_UNAVAILABLE',
        message: `Room ${room.name} is not available at ${timeSlot} on ${date}. Please select a different time.`
      });
    }

    // Use the already constructed startDateTime from earlier, avoid redeclaration
    // Calculate endDateTime based on startDateTime and durationMinutes
    const endDateTime = new Date(startDateTime.getTime() + (durationMinutes * 60 * 1000));

    // Validate invitees if provided
    let invitees = [];
    if (inviteeUserIds.length > 0) {
      invitees = await User.find({ _id: { $in: inviteeUserIds } });
      if (invitees.length !== inviteeUserIds.length) {
        return res.status(400).json({
          success: false,
          message: 'One or more invitees not found'
        });
      }
    }

    // Create booking using the simple Booking model format
    const booking = new Booking({
      roomId: roomId,
      title: title,
      organizerUserId: organizerUserId,
      inviteeUserIds: inviteeUserIds,
      start: startDateTime,
      end: endDateTime,
      durationMinutes: durationMinutes,
      status: 'confirmed'
    });

    // Save booking
    await booking.save();
    console.log(`✅ Booking created with ID: ${booking._id}`);

    // Populate booking for response
    await booking.populate([
      { path: 'roomId', select: 'name location capacity' },
      { path: 'organizerUserId', select: 'name email' },
      { path: 'inviteeUserIds', select: 'name email' }
    ]);

    // Update flexible availability system
    console.log('📝 Updating flexible availability system...');
    try {
      // Convert start and end times to HH:MM format
      const startTimeStr = startDateTime.toTimeString().substring(0, 5); // "10:00"
      const endTimeStr = endDateTime.toTimeString().substring(0, 5);     // "11:30"
      
      // Block the time slot in the room's flexible availability
      await room.blockTimeSlot(
        date, 
        startTimeStr, 
        endTimeStr, 
        booking._id, 
        'booked'
      );
      
      console.log('✅ Flexible availability updated - room now unavailable for this slot');
    } catch (flexError) {
      console.error('⚠️ Error updating flexible availability:', flexError);
      // Continue - booking is still saved
    }

    // Send confirmation emails
    console.log('📧 Sending confirmation emails...');
    try {
      const emailResult = await simpleEmailService.sendBookingConfirmation(booking);
      
      if (emailResult.success) {
        console.log(`✅ Confirmation emails sent successfully`);
      } else {
        console.log(`⚠️  Email sending failed: ${emailResult.message}`);
      }
    } catch (emailError) {
      console.error('❌ Email sending error:', emailError);
    }

    // Return success response
    res.status(201).json({
      success: true,
      message: 'Booking created successfully',
      data: {
        booking: {
          id: booking._id,
          title: booking.title,
          room: booking.roomId,
          organizer: booking.organizerUserId,
          invitees: booking.inviteeUserIds,
          start: booking.start,
          end: booking.end,
          duration: booking.durationMinutes,
          status: booking.status,
          createdAt: booking.createdAt
        },
        roomNowUnavailable: !isStillAvailable
      }
    });

  } catch (error) {
    console.error('❌ Error creating booking:', error);
    
    // Check if it's a duplicate key error (race condition)
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_BOOKING',
        message: 'This time slot was just booked by someone else. Please select a different time.'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Error creating booking',
      error: error.message
    });
  }
});

// @desc    Get all rooms with their availability for a date
// @route   GET /api/simple-bookings/all-rooms-availability/:date
// @access  Public
const getAllRoomsAvailability = asyncHandler(async (req, res) => {
  try {
    const { date } = req.params;

    if (!date) {
      return res.status(400).json({
        success: false,
        message: 'Date is required'
      });
    }

    console.log(`📅 Getting all rooms availability for ${date}`);

    // Use flexible availability system to get all rooms availability
    const dateObj = new Date(date);
    const dayName = dateObj.toLocaleString('en-US', { weekday: 'long' }).toLowerCase();
    
    // Get all active rooms with availability flags
    const allRooms = await MeetingRoom.find({
      'availability.isActive': true,
      status: 'active'
    }).select('name description capacity location amenities equipment isAvailable availabilityStatus currentBooking nextAvailableAt availability priority')
      .sort({ priority: -1, capacity: 1 });
    
    const roomsAvailability = [];
    
    for (const room of allRooms) {
      try {
        // Get weekly schedule for this day
        const weeklySchedule = room.availability.weeklySchedule[dayName] || [];
        
        // Get available time slots
        const availableSlots = await room.getAvailableSlots(dateObj);
        
        // Get blocked slots
        const blockedSlots = room.getBlockedSlots(dateObj);
        
        roomsAvailability.push({
          id: room._id,
          name: room.name,
          description: room.description,
          location: room.location,
          capacity: room.capacity,
          
          // ✅ ALWAYS INCLUDE AVAILABILITY FLAGS
          available: room.isAvailable,
          isAvailable: room.isAvailable,
          availabilityStatus: room.availabilityStatus,
          currentBooking: room.currentBooking,
          nextAvailableAt: room.nextAvailableAt,
          
          amenities: room.amenities?.map(a => ({
            name: a.name,
            description: a.description,
            isAvailable: a.isAvailable
          })) || [],
          equipment: room.equipment || [],
          weeklySchedule: weeklySchedule,
          timeSlots: availableSlots.map(slot => ({
            time: slot.start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
            endTime: slot.end.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
            available: slot.available,
            reason: slot.reason,
            timeRange: slot.timeRange
          })),
          blockedSlots: blockedSlots,
          hasAvailability: weeklySchedule.length > 0,
          totalSlots: availableSlots.length,
          availableCount: availableSlots.filter(s => s.available).length,
          blockedCount: availableSlots.filter(s => !s.available).length,
          priority: room.priority
        });
        
      } catch (roomError) {
        console.error(`❌ Error processing room ${room.name}:`, roomError);
        // Still add the room but with error info
        roomsAvailability.push({
          id: room._id,
          name: room.name,
          error: roomError.message,
          
          // ✅ INCLUDE AVAILABILITY FLAGS EVEN ON ERROR
          available: false,
          isAvailable: false,
          availabilityStatus: 'error',
          currentBooking: null,
          nextAvailableAt: null,
          
          hasAvailability: false,
          totalSlots: 0,
          availableCount: 0,
          blockedCount: 0
        });
      }
    }

    res.status(200).json({
      success: true,
      message: 'All rooms availability retrieved successfully',
      data: {
        date,
        rooms: roomsAvailability,
        totalRooms: roomsAvailability.length
      }
    });

  } catch (error) {
    console.error('❌ Error getting all rooms availability:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting all rooms availability',
      error: error.message
    });
  }
});

// @desc    Test email service
// @route   POST /api/simple-bookings/test-email
// @access  Private
const testEmail = asyncHandler(async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email address is required'
      });
    }

    console.log(`📧 Testing email service with ${email}`);

    const result = await simpleEmailService.testEmail(email);

    if (result.success) {
      res.status(200).json({
        success: true,
        message: 'Test email sent successfully',
        data: {
          messageId: result.messageId
        }
      });
    } else {
      res.status(500).json({
        success: false,
        message: 'Failed to send test email',
        error: result.message
      });
    }

  } catch (error) {
    console.error('❌ Error testing email:', error);
    res.status(500).json({
      success: false,
      message: 'Error testing email service',
      error: error.message
    });
  }
});

module.exports = {
  getAvailableRooms,
  getRoomAvailability,
  createSimpleBooking,
  getAllRoomsAvailability,
  testEmail
};
