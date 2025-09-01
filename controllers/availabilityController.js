const Booking = require('../models/Booking');
const MeetingRoom = require('../models/MeetingRoom');
const moment = require('moment-timezone');
const asyncHandler = require('express-async-handler');

// Debug logging for availability issues
const DEBUG_AVAILABILITY = true;

// Set timezone to Africa/Cairo as specified
const TIMEZONE = 'Africa/Cairo';
const BUSINESS_HOURS = {
  start: 8, // 8:00 AM
  end: 18   // 6:00 PM
};

// Utility function to get Cairo timezone date
const getCairoDate = (date) => {
  if (date) {
    return moment.tz(date, TIMEZONE);
  }
  return moment.tz(TIMEZONE);
};

// Utility function to generate 30-minute time slots for a day
const generateTimeSlots = () => {
  const slots = [];
  for (let hour = BUSINESS_HOURS.start; hour < BUSINESS_HOURS.end; hour++) {
    slots.push(`${hour.toString().padStart(2, '0')}:00`);
    slots.push(`${hour.toString().padStart(2, '0')}:30`);
  }
  return slots;
};

// Utility function to check if at least one room is available for a 30-minute slot
const checkSlotAvailability = async (date, time) => {
  const activeRooms = await MeetingRoom.find({ 
    status: 'active', 
    'availability.isActive': true 
  }).sort({ priority: -1, capacity: 1 });
  
  for (const room of activeRooms) {
    const [hours, minutes] = time.split(':').map(Number);
    
    // Create a proper Cairo timezone date for the slot
    const slotStart = getCairoDate(`${date}T${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`);
    const slotEnd = slotStart.clone().add(30, 'minutes');
    
    console.log(`🔍 Checking availability for room ${room.name} at ${slotStart.format('YYYY-MM-DD HH:mm')} to ${slotEnd.format('HH:mm')} (Cairo time)`);
    
    // Check if this room has any conflicts in this 30-minute window
    // Convert to UTC for database query
    const conflicts = await Booking.findConflicts(room._id, slotStart.utc().toDate(), slotEnd.utc().toDate());
    
    if (conflicts.length > 0) {
      console.log(`❌ Found ${conflicts.length} conflicts:`, conflicts.map(c => ({ 
        title: c.title, 
        start: getCairoDate(c.start).format('YYYY-MM-DD HH:mm'), 
        end: getCairoDate(c.end).format('YYYY-MM-DD HH:mm'),
        cairoTimes: `${getCairoDate(c.start).format('HH:mm')}-${getCairoDate(c.end).format('HH:mm')}`
      })));
    } else {
      console.log(`✅ Room ${room.name} is available for this slot`);
    }
    
    if (conflicts.length === 0) {
      return true; // At least one room is available
    }
  }
  
  console.log(`❌ No rooms available for ${time} on ${date}`);
  return false; // No rooms available
};

// @desc    Get available dates
// @route   GET /api/availability/dates
// @access  Public
const getAvailableDates = asyncHandler(async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const maxDays = Math.min(parseInt(days), 90); // Cap at 90 days
    
    const today = getCairoDate();
    const availableDates = [];
    
    for (let i = 0; i < maxDays; i++) {
      const checkDate = today.clone().add(i, 'days');
      const dateStr = checkDate.format('YYYY-MM-DD');
      
      // Skip weekends (Friday = 5, Saturday = 6 for Middle East)
      if (checkDate.day() === 5 || checkDate.day() === 6) {
        continue;
      }
      
      // Check if this date has any available slots
      let hasAvailability = false;
      const timeSlots = generateTimeSlots();
      
      for (const time of timeSlots) {
        const isAvailable = await checkSlotAvailability(checkDate.format('YYYY-MM-DD'), time);
        if (isAvailable) {
          hasAvailability = true;
          break;
        }
      }
      
      availableDates.push({
        date: dateStr,
        hasAvailability
      });
    }
    
    res.json({
      success: true,
      data: availableDates.filter(d => d.hasAvailability).map(d => d.date)
    });
    
  } catch (error) {
    console.error('Error getting available dates:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching available dates'
    });
  }
});

// @desc    Get available slots for a specific date
// @route   GET /api/availability/slots?date=YYYY-MM-DD
// @access  Public
const getAvailableSlots = asyncHandler(async (req, res) => {
  try {
    const { date } = req.query;
    
    if (!date) {
      return res.status(400).json({
        success: false,
        message: 'Date parameter is required (YYYY-MM-DD format)'
      });
    }
    
    // Validate date format
    const requestedDate = getCairoDate(date);
    if (!requestedDate.isValid()) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date format. Use YYYY-MM-DD format'
      });
    }
    
    // Check if date is in the past
    const today = getCairoDate().startOf('day');
    if (requestedDate.isBefore(today)) {
      return res.status(400).json({
        success: false,
        message: 'Cannot get availability for past dates'
      });
    }
    
    // Check if date is weekend (Friday = 5, Saturday = 6 for Middle East)
    if (requestedDate.day() === 5 || requestedDate.day() === 6) {
      return res.status(400).json({
        success: false,
        message: 'Bookings are not available on weekends (Friday and Saturday)'
      });
    }
    
    const timeSlots = generateTimeSlots();
    const slots = [];
    
    // If it's today, filter out past time slots
    const now = getCairoDate();
    const isToday = requestedDate.format('YYYY-MM-DD') === now.format('YYYY-MM-DD');
    
    for (const time of timeSlots) {
      const [hours, minutes] = time.split(':').map(Number);
      const slotDateTime = requestedDate.clone().hours(hours).minutes(minutes);
      
      // Skip past slots if it's today
      if (isToday && slotDateTime.isBefore(now)) {
        continue;
      }
      
      const isAvailable = await checkSlotAvailability(date, time);
      
      slots.push({
        time,
        isAvailable
      });
    }
    
    res.json({
      success: true,
      data: {
        date,
        slots
      }
    });
    
  } catch (error) {
    console.error('Error getting available slots:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching available slots'
    });
  }
});

// @desc    Get available durations for a specific room and start time
// @route   GET /api/availability/durations?roomId=ROOM_ID&start=ISO_DATETIME
// @access  Public
const getAvailableDurations = asyncHandler(async (req, res) => {
  try {
    const { roomId, start } = req.query;
    
    if (!roomId || !start) {
      return res.status(400).json({
        success: false,
        message: 'roomId and start parameters are required'
      });
    }
    
    // Validate room exists and is active
    const room = await MeetingRoom.findOne({ 
      _id: roomId, 
      status: 'active', 
      'availability.isActive': true 
    });
    if (!room) {
      return res.status(404).json({
        success: false,
        message: 'Room not found or not active'
      });
    }
    
    // Parse start time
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
        message: 'Start time must be on a 30-minute boundary (e.g., :00 or :30)'
      });
    }
    
    // Check if start time is in the past
    const now = getCairoDate();
    if (startTime.isBefore(now)) {
      return res.status(400).json({
        success: false,
        message: 'Start time cannot be in the past'
      });
    }
    
    // Check if date is weekend (Friday = 5, Saturday = 6 for Middle East)
    if (startTime.day() === 5 || startTime.day() === 6) {
      return res.status(400).json({
        success: false,
        message: 'Bookings are not available on weekends (Friday and Saturday)'
      });
    }
    
          // Check available durations: 30, 60, 90, 120 minutes
    const possibleDurations = [30, 60, 90, 120];
    const allowedDurations = [];
    
    for (const duration of possibleDurations) {
      const endTime = startTime.clone().add(duration, 'minutes');
      
      // Check if this duration extends beyond business hours
      if (endTime.hours() >= BUSINESS_HOURS.end || 
          (endTime.hours() === BUSINESS_HOURS.end && endTime.minutes() > 0)) {
        console.log(`Duration ${duration} extends beyond business hours`);
        break; // Stop checking longer durations
      }
      
      // Check for conflicts in this time range
      // Convert to UTC for database query
      const conflicts = await Booking.findConflicts(
        roomId, 
        startTime.utc().toDate(), 
        endTime.utc().toDate()
      );
      
      console.log(`Duration ${duration}: ${conflicts.length} conflicts found`);
      if (conflicts.length > 0) {
        console.log('Blocking conflicts:', conflicts.map(c => ({ 
          title: c.title, 
          start: c.start, 
          end: c.end 
        })));
      }
      
      if (conflicts.length === 0) {
        allowedDurations.push(duration);
      } else {
        break; // Stop at first conflict
      }
    }
    
    res.json({
      success: true,
      data: {
        roomId,
        start: startTime.toISOString(),
        allowedDurations
      }
    });
    
  } catch (error) {
    console.error('Error getting available durations:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching available durations'
    });
  }
});

// @desc    Get available rooms for a specific date and time slot
// @route   GET /api/availability/rooms?date=YYYY-MM-DD&time=HH:mm
// @access  Public
const getAvailableRooms = asyncHandler(async (req, res) => {
  try {
    const { date, time } = req.query;
    
    if (!date || !time) {
      return res.status(400).json({
        success: false,
        message: 'Date and time parameters are required (date: YYYY-MM-DD, time: HH:mm)'
      });
    }
    
    console.log(`🔍 Getting available rooms for ${date} at ${time}`);
    
    // Get all rooms first
    const allRooms = await MeetingRoom.find({ 
      status: 'active', 
      'availability.isActive': true 
    }).sort({ name: 1 });
    console.log(`🏢 Found ${allRooms.length} active rooms in database`);
    
    if (allRooms.length === 0) {
      return res.json({
        success: true,
        data: [],
        meta: {
          date,
          time,
          totalRooms: 0,
          availableRooms: 0,
          message: 'No active rooms found in database'
        }
      });
    }
    
    // For now, return all rooms to test the basic functionality
    // Later we'll add the conflict checking logic
    const availableRooms = allRooms.map(room => ({
      id: room._id,
      name: room.name,
      capacity: room.capacity,
      location: room.location,
      isActive: room.isActive
    }));
    
    console.log(`✅ Returning ${availableRooms.length} available rooms`);
    
    res.json({
      success: true,
      data: availableRooms,
      meta: {
        date,
        time,
        timeSlot: `${time} - ${moment(time, 'HH:mm').add(30, 'minutes').format('HH:mm')}`,
        totalRooms: allRooms.length,
        availableRooms: availableRooms.length
      }
    });
    
  } catch (error) {
    console.error('❌ Error getting available rooms:', error.message);
    console.error('Stack trace:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error fetching available rooms',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

module.exports = {
  getAvailableDates,
  getAvailableSlots,
  getAvailableDurations,
  getAvailableRooms
};
