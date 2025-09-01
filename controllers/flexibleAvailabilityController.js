const asyncHandler = require('express-async-handler');
const MeetingRoom = require('../models/MeetingRoom');
const Booking = require('../models/Booking');
const moment = require('moment-timezone');

// Set timezone to Africa/Cairo
const TIMEZONE = 'Africa/Cairo';

// @desc    Get room availability with flexible time slots
// @route   GET /api/flexible-availability/room/:roomId/date/:date
// @access  Public
const getRoomAvailability = asyncHandler(async (req, res) => {
  try {
    const { roomId, date } = req.params;
    
    console.log(`🏢 Getting flexible availability for room ${roomId} on ${date}`);
    
    // Find the room
    const room = await MeetingRoom.findById(roomId);
    if (!room) {
      return res.status(404).json({
        success: false,
        message: 'Room not found'
      });
    }
    
    if (!room.availability?.isActive || room.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'Room is not available for booking'
      });
    }
    
    // Get the day name
    const targetDate = new Date(date);
    const dayName = targetDate.toLocaleString('en-US', { weekday: 'long' }).toLowerCase();
    
    // Get weekly schedule for this day
    const weeklySchedule = room.availability.weeklySchedule[dayName] || [];
    
    // Get available time slots using the room's method
    const availableSlots = await room.getAvailableSlots(targetDate);
    
    // Get blocked slots
    const blockedSlots = room.getBlockedSlots(targetDate);
    
    console.log(`✅ Found ${weeklySchedule.length} time ranges, ${availableSlots.length} slots, ${blockedSlots.length} blocked`);
    
    res.status(200).json({
      success: true,
      data: {
        roomId: room._id,
        roomName: room.name,
        date: date,
        dayName: dayName,
        weeklySchedule: weeklySchedule,
        availableSlots: availableSlots.map(slot => ({
          start: slot.start,
          end: slot.end,
          startTime: slot.start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
          endTime: slot.end.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
          available: slot.available,
          reason: slot.reason,
          timeRange: slot.timeRange,
          bookingId: slot.bookingId
        })),
        blockedSlots: blockedSlots,
        totalSlots: availableSlots.length,
        availableCount: availableSlots.filter(s => s.available).length,
        blockedCount: availableSlots.filter(s => !s.available).length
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

// @desc    Get all rooms availability for a date with flexible time slots
// @route   GET /api/flexible-availability/all-rooms/:date
// @access  Public
const getAllRoomsAvailability = asyncHandler(async (req, res) => {
  try {
    const { date } = req.params;
    
    console.log(`🏢 Getting flexible availability for all rooms on ${date}`);
    
    // Get all active rooms
    const rooms = await MeetingRoom.find({
      'availability.isActive': true,
      status: 'active'
    }).sort({ priority: -1, capacity: 1 });
    
    if (rooms.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No active rooms found'
      });
    }
    
    const targetDate = new Date(date);
    const dayName = targetDate.toLocaleString('en-US', { weekday: 'long' }).toLowerCase();
    
    const roomsAvailability = [];
    
    for (const room of rooms) {
      try {
        // Get weekly schedule for this day
        const weeklySchedule = room.availability.weeklySchedule[dayName] || [];
        
        // Get available time slots
        const availableSlots = await room.getAvailableSlots(targetDate);
        
        // Get blocked slots
        const blockedSlots = room.getBlockedSlots(targetDate);
        
        roomsAvailability.push({
          id: room._id,
          name: room.name,
          description: room.description,
          location: room.location,
          capacity: room.capacity,
          amenities: room.amenities?.map(a => ({
            name: a.name,
            description: a.description,
            isAvailable: a.isAvailable
          })) || [],
          weeklySchedule: weeklySchedule,
          timeSlots: availableSlots.map(slot => ({
            start: slot.start,
            end: slot.end,
            startTime: slot.start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
            endTime: slot.end.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
            available: slot.available,
            reason: slot.reason,
            timeRange: slot.timeRange
          })),
          blockedSlots: blockedSlots,
          hasAvailability: weeklySchedule.length > 0,
          totalSlots: availableSlots.length,
          availableCount: availableSlots.filter(s => s.available).length,
          blockedCount: availableSlots.filter(s => !s.available).length
        });
        
      } catch (roomError) {
        console.error(`❌ Error processing room ${room.name}:`, roomError);
        // Still add the room but with error info
        roomsAvailability.push({
          id: room._id,
          name: room.name,
          error: roomError.message,
          hasAvailability: false,
          totalSlots: 0,
          availableCount: 0,
          blockedCount: 0
        });
      }
    }
    
    const totalAvailableSlots = roomsAvailability.reduce((sum, room) => sum + (room.availableCount || 0), 0);
    const totalBlockedSlots = roomsAvailability.reduce((sum, room) => sum + (room.blockedCount || 0), 0);
    
    console.log(`✅ Processed ${roomsAvailability.length} rooms, ${totalAvailableSlots} available slots, ${totalBlockedSlots} blocked`);
    
    res.status(200).json({
      success: true,
      data: {
        date: date,
        dayName: dayName,
        rooms: roomsAvailability,
        summary: {
          totalRooms: roomsAvailability.length,
          roomsWithAvailability: roomsAvailability.filter(r => r.hasAvailability).length,
          totalAvailableSlots: totalAvailableSlots,
          totalBlockedSlots: totalBlockedSlots,
          totalSlots: totalAvailableSlots + totalBlockedSlots
        }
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

// @desc    Block time slot for maintenance or other reasons
// @route   POST /api/flexible-availability/block-slot
// @access  Private (Admin)
const blockTimeSlot = asyncHandler(async (req, res) => {
  try {
    const { roomId, date, fromTime, toTime, reason = 'maintenance' } = req.body;
    
    console.log(`🚫 Blocking time slot for room ${roomId}: ${date} ${fromTime}-${toTime} (${reason})`);
    
    // Validate input
    if (!roomId || !date || !fromTime || !toTime) {
      return res.status(400).json({
        success: false,
        message: 'roomId, date, fromTime, and toTime are required'
      });
    }
    
    // Find the room
    const room = await MeetingRoom.findById(roomId);
    if (!room) {
      return res.status(404).json({
        success: false,
        message: 'Room not found'
      });
    }
    
    // Block the time slot
    await room.blockTimeSlot(date, fromTime, toTime, null, reason);
    
    console.log(`✅ Time slot blocked successfully`);
    
    res.status(200).json({
      success: true,
      message: 'Time slot blocked successfully',
      data: {
        roomId: room._id,
        roomName: room.name,
        date: date,
        fromTime: fromTime,
        toTime: toTime,
        reason: reason
      }
    });
    
  } catch (error) {
    console.error('❌ Error blocking time slot:', error);
    res.status(500).json({
      success: false,
      message: 'Error blocking time slot',
      error: error.message
    });
  }
});

// @desc    Unblock time slot
// @route   POST /api/flexible-availability/unblock-slot
// @access  Private (Admin)
const unblockTimeSlot = asyncHandler(async (req, res) => {
  try {
    const { roomId, date, fromTime, toTime } = req.body;
    
    console.log(`✅ Unblocking time slot for room ${roomId}: ${date} ${fromTime}-${toTime}`);
    
    // Validate input
    if (!roomId || !date || !fromTime || !toTime) {
      return res.status(400).json({
        success: false,
        message: 'roomId, date, fromTime, and toTime are required'
      });
    }
    
    // Find the room
    const room = await MeetingRoom.findById(roomId);
    if (!room) {
      return res.status(404).json({
        success: false,
        message: 'Room not found'
      });
    }
    
    // Unblock the time slot
    await room.unblockTimeSlot(date, fromTime, toTime);
    
    console.log(`✅ Time slot unblocked successfully`);
    
    res.status(200).json({
      success: true,
      message: 'Time slot unblocked successfully',
      data: {
        roomId: room._id,
        roomName: room.name,
        date: date,
        fromTime: fromTime,
        toTime: toTime
      }
    });
    
  } catch (error) {
    console.error('❌ Error unblocking time slot:', error);
    res.status(500).json({
      success: false,
      message: 'Error unblocking time slot',
      error: error.message
    });
  }
});

// @desc    Update room availability when booking is confirmed
// @route   POST /api/flexible-availability/update-for-booking
// @access  Internal (used by booking controllers)
const updateAvailabilityForBooking = asyncHandler(async (req, res) => {
  try {
    const { roomId, bookingId, date, startTime, endTime, action = 'block' } = req.body;
    
    console.log(`📅 ${action === 'block' ? 'Blocking' : 'Unblocking'} availability for booking ${bookingId}`);
    
    // Find the room
    const room = await MeetingRoom.findById(roomId);
    if (!room) {
      return res.status(404).json({
        success: false,
        message: 'Room not found'
      });
    }
    
    // Convert times to HH:MM format
    const fromTime = startTime.substring(0, 5); // "10:00"
    const toTime = endTime.substring(0, 5);     // "11:30"
    
    if (action === 'block') {
      // Block the time slot for this booking
      await room.blockTimeSlot(date, fromTime, toTime, bookingId, 'booked');
      
      // Update analytics
      const duration = (new Date(date + 'T' + endTime) - new Date(date + 'T' + startTime)) / (1000 * 60);
      await room.updateAnalytics(duration);
    } else if (action === 'unblock') {
      // Unblock the time slot (booking cancelled)
      await room.unblockTimeSlot(date, fromTime, toTime, bookingId);
    }
    
    console.log(`✅ Availability updated successfully`);
    
    res.status(200).json({
      success: true,
      message: `Availability ${action === 'block' ? 'blocked' : 'unblocked'} successfully`,
      data: {
        roomId: room._id,
        bookingId: bookingId,
        date: date,
        fromTime: fromTime,
        toTime: toTime,
        action: action
      }
    });
    
  } catch (error) {
    console.error('❌ Error updating availability for booking:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating availability for booking',
      error: error.message
    });
  }
});

module.exports = {
  getRoomAvailability,
  getAllRoomsAvailability,
  blockTimeSlot,
  unblockTimeSlot,
  updateAvailabilityForBooking
};
