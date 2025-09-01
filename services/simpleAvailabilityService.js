const Booking = require('../models/Booking');
const MeetingRoom = require('../models/MeetingRoom');
const moment = require('moment-timezone');

// Set timezone to Africa/Cairo
const TIMEZONE = 'Africa/Cairo';

class SimpleAvailabilityService {
  
  /**
   * Get available rooms for a specific date and time slot
   */
  async getAvailableRooms(date, timeSlot, durationMinutes = 60) {
    try {
      console.log(`🔍 Getting available rooms for ${date} at ${timeSlot} (${durationMinutes}min)`);
      
      // Get all active meeting rooms
      const allRooms = await MeetingRoom.find({ 
        'availability.isActive': true,
        status: 'active'
      }).sort({ priority: -1, capacity: 1 });
      
      const availableRooms = [];
      
      for (const room of allRooms) {
        const isAvailable = await this.isRoomAvailable(room._id, date, timeSlot, durationMinutes);
        
        availableRooms.push({
          id: room._id,
          name: room.name,
          description: room.description,
          location: room.location,
          capacity: room.capacity,
          available: isAvailable,
          amenities: (room.amenities || []).map(amenity => ({
            name: amenity.name,
            description: amenity.description,
            isAvailable: amenity.isAvailable
          })),
          equipment: room.equipment || [],
          operatingHours: room.availability?.operatingHours || {},
          priority: room.priority
        });
      }
      
      console.log(`✅ Found ${availableRooms.filter(r => r.available).length} available rooms out of ${allRooms.length}`);
      return availableRooms;
      
    } catch (error) {
      console.error('❌ Error getting available rooms:', error);
      throw new Error(`Failed to get available rooms: ${error.message}`);
    }
  }
  
  /**
   * Check if a specific room is available for a time slot
   */
  async isRoomAvailable(roomId, date, timeSlot, durationMinutes = 60) {
    try {
      // Parse the time slot and create start/end times
      const [hours, minutes] = timeSlot.split(':').map(Number);
      
      // Create start time in Cairo timezone
      const startTime = moment.tz(date, TIMEZONE)
        .set({
          hour: hours,
          minute: minutes,
          second: 0,
          millisecond: 0
        });
      
      // Create end time
      const endTime = startTime.clone().add(durationMinutes, 'minutes');
      
      console.log(`   🔍 Checking room ${roomId} from ${startTime.format()} to ${endTime.format()}`);
      
      // Check for conflicting bookings
      const conflicts = await Booking.find({
        $or: [
          { room: roomId },
          { roomId: roomId }
        ],
        status: { $in: ['confirmed', 'pending'] },
        $or: [
          {
            // Booking starts before our slot ends AND booking ends after our slot starts
            $and: [
              {
                $or: [
                  { startTime: { $lt: endTime.toDate() } },
                  { start: { $lt: endTime.toDate() } }
                ]
              },
              {
                $or: [
                  { endTime: { $gt: startTime.toDate() } },
                  { end: { $gt: startTime.toDate() } }
                ]
              }
            ]
          }
        ]
      });
      
      if (conflicts.length > 0) {
        console.log(`   ❌ Room ${roomId} has ${conflicts.length} conflicts`);
        conflicts.forEach(conflict => {
          const conflictStart = moment.tz(conflict.startTime || conflict.start, TIMEZONE);
          const conflictEnd = moment.tz(conflict.endTime || conflict.end, TIMEZONE);
          console.log(`      - "${conflict.title || conflict.bookingDetails?.title}" ${conflictStart.format('HH:mm')}-${conflictEnd.format('HH:mm')}`);
        });
        return false;
      }
      
      console.log(`   ✅ Room ${roomId} is available`);
      return true;
      
    } catch (error) {
      console.error(`❌ Error checking room availability for ${roomId}:`, error);
      return false;
    }
  }
  
  /**
   * Get available time slots for a specific room and date
   */
  async getRoomDayAvailability(roomId, date) {
    try {
      console.log(`📅 Getting day availability for room ${roomId} on ${date}`);
      
      // Generate time slots (8 AM to 6 PM, 30-minute intervals)
      const timeSlots = [];
      const businessStart = 8; // 8 AM
      const businessEnd = 18; // 6 PM
      
      for (let hour = businessStart; hour < businessEnd; hour++) {
        timeSlots.push(`${hour.toString().padStart(2, '0')}:00`);
        timeSlots.push(`${hour.toString().padStart(2, '0')}:30`);
      }
      
      // Check availability for each slot
      const slotsWithAvailability = [];
      
      for (const timeSlot of timeSlots) {
        const available = await this.isRoomAvailable(roomId, date, timeSlot, 60);
        
        slotsWithAvailability.push({
          time: timeSlot,
          available: available
        });
      }
      
      console.log(`✅ Generated availability for ${slotsWithAvailability.length} time slots`);
      return slotsWithAvailability;
      
    } catch (error) {
      console.error('❌ Error getting room day availability:', error);
      throw new Error(`Failed to get room day availability: ${error.message}`);
    }
  }
  
  /**
   * Get all available time slots for all rooms on a date
   */
  async getAllRoomsAvailability(date) {
    try {
      console.log(`📅 Getting availability for all rooms on ${date}`);
      
      // Get all active rooms
      const rooms = await MeetingRoom.find({ 
        'availability.isActive': true,
        status: 'active'
      }).sort({ priority: -1, capacity: 1 });
      
      const roomsAvailability = [];
      
      for (const room of rooms) {
        const dayAvailability = await this.getRoomDayAvailability(room._id, date);
        
        roomsAvailability.push({
          id: room._id,
          name: room.name,
          location: room.location,
          capacity: room.capacity,
          timeSlots: dayAvailability
        });
      }
      
      console.log(`✅ Retrieved availability for ${roomsAvailability.length} rooms`);
      return roomsAvailability;
      
    } catch (error) {
      console.error('❌ Error getting all rooms availability:', error);
      throw new Error(`Failed to get all rooms availability: ${error.message}`);
    }
  }
  
  /**
   * Mark a time slot as booked (this happens automatically when a booking is created)
   * This is just for verification - the database booking creation handles the actual blocking
   */
  async markSlotAsBooked(roomId, date, timeSlot, durationMinutes, bookingId) {
    try {
      console.log(`📝 Slot marked as booked: Room ${roomId}, ${date} at ${timeSlot} (${durationMinutes}min) - Booking: ${bookingId}`);
      
      // Verify the slot is now unavailable
      const isStillAvailable = await this.isRoomAvailable(roomId, date, timeSlot, durationMinutes);
      
      if (isStillAvailable) {
        console.log(`⚠️  Warning: Room still shows as available after booking creation`);
        return false;
      } else {
        console.log(`✅ Confirmed: Room is now properly marked as unavailable`);
        return true;
      }
      
    } catch (error) {
      console.error('❌ Error verifying booking status:', error);
      return false;
    }
  }
}

// Export singleton
const simpleAvailabilityService = new SimpleAvailabilityService();
module.exports = simpleAvailabilityService;
