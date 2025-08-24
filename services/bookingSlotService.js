const BookingSlot = require('../models/BookingSlot');
const MeetingRoom = require('../models/MeetingRoom');

class BookingSlotService {
  // Update booking slots when a booking is created
  async updateSlotsOnBooking(booking) {
    try {
      const { room, timeSlot } = booking;
      const { startTime, endTime } = timeSlot;
      const startDate = new Date(startTime);
      const endDate = new Date(endTime);

      console.log(`🔄 Updating booking slots for room ${room} from ${startTime} to ${endTime}`);

      // Handle cross-day bookings (if booking spans multiple days)
      const daysDifference = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));
      const dateRange = [];
      
      for (let i = 0; i <= daysDifference; i++) {
        const currentDay = new Date(startDate);
        currentDay.setDate(startDate.getDate() + i);
        dateRange.push({
          start: new Date(currentDay.setHours(0, 0, 0, 0)),
          end: new Date(currentDay.setHours(23, 59, 59, 999))
        });
      }

      // Find all booking slots that overlap with the booked time across all affected days
      const overlappingSlots = await BookingSlot.find({
        room: room,
        $and: [
          // Must be in one of the affected date ranges
          {
            $or: dateRange.map(dateObj => ({
              date: { $gte: dateObj.start, $lte: dateObj.end }
            }))
          },
          // Must have time overlap with the booking
          {
            $or: [
              // Slot starts during the booking
              {
                startTime: { $gte: startTime, $lt: endTime }
              },
              // Slot ends during the booking
              {
                endTime: { $gt: startTime, $lte: endTime }
              },
              // Booking is entirely within the slot
              {
                startTime: { $lte: startTime },
                endTime: { $gte: endTime }
              },
              // Slot is entirely within the booking
              {
                startTime: { $gte: startTime },
                endTime: { $lte: endTime }
              }
            ]
          }
        ],
        status: 'available'
      });

      // Update overlapping slots to booked status
      const updatePromises = overlappingSlots.map(slot => {
        console.log(`📅 Updating slot: ${slot.startTime} - ${slot.endTime} to 'booked'`);
        slot.status = 'booked';
        slot.booking = booking._id;
        slot.bookedAt = new Date();
        slot.bookingReference = {
          bookingId: booking._id,
          bookingNumber: booking.metadata?.bookingNumber,
          organizerName: booking.bookingDetails?.organizer?.name
        };
        return slot.save();
      });

      const updatedSlots = await Promise.all(updatePromises);

      console.log(`✅ Updated ${updatedSlots.length} booking slots to 'booked' status across ${daysDifference + 1} day(s)`);
      
      // Also update room availability cache if it exists
      await this.updateRoomAvailabilityCache(room, startTime, endTime, 'booked');
      
      return {
        updatedCount: updatedSlots.length,
        slots: updatedSlots,
        affectedDays: daysDifference + 1
      };

    } catch (error) {
      console.error('❌ Error updating booking slots:', error);
      throw error;
    }
  }

  // Release booking slots when a booking is cancelled
  async releaseSlotsOnCancellation(booking) {
    try {
      const { room, timeSlot } = booking;
      const { startTime, endTime } = timeSlot;

      console.log(`🔄 Releasing booking slots for room ${room} from ${startTime} to ${endTime}`);

      // Find all booking slots that were booked for this booking (comprehensive search)
      const bookedSlots = await BookingSlot.find({
        $or: [
          // Slots directly linked to this booking
          { booking: booking._id },
          // Slots that have this booking in their reference (backup search)
          { 'bookingReference.bookingId': booking._id }
        ],
        status: 'booked'
      });

      console.log(`📅 Found ${bookedSlots.length} slots linked to booking ${booking._id || booking.id}`);

      // Release the slots back to available status
      const releasePromises = bookedSlots.map(slot => {
        console.log(`📅 Releasing slot: ${slot.startTime} - ${slot.endTime} back to 'available'`);
        slot.status = 'available';
        slot.booking = null;
        slot.bookedAt = null;
        slot.bookingReference = undefined;
        slot.releasedAt = new Date();
        return slot.save();
      });

      const releasedSlots = await Promise.all(releasePromises);

      console.log(`✅ Released ${releasedSlots.length} booking slots back to 'available' status`);

      // Update room availability cache
      await this.updateRoomAvailabilityCache(room, startTime, endTime, 'available');

      // Double-check: Look for any remaining slots that might have been missed
      const remainingSlots = await BookingSlot.find({
        room: room,
        $or: [
          { booking: booking._id },
          { 'bookingReference.bookingId': booking._id }
        ],
        status: 'booked'
      });

      if (remainingSlots.length > 0) {
        console.log(`⚠️ Warning: Found ${remainingSlots.length} additional slots that were not released. Cleaning them up now...`);
        
        const cleanupPromises = remainingSlots.map(slot => {
          slot.status = 'available';
          slot.booking = null;
          slot.bookedAt = null;
          slot.bookingReference = undefined;
          slot.releasedAt = new Date();
          return slot.save();
        });
        
        const cleanedSlots = await Promise.all(cleanupPromises);
        console.log(`✅ Additional cleanup: Released ${cleanedSlots.length} more slots`);
        
        return {
          releasedCount: releasedSlots.length + cleanedSlots.length,
          slots: [...releasedSlots, ...cleanedSlots],
          additionalCleanup: cleanedSlots.length
        };
      }

      return {
        releasedCount: releasedSlots.length,
        slots: releasedSlots,
        additionalCleanup: 0
      };

    } catch (error) {
      console.error('❌ Error releasing booking slots:', error);
      throw error;
    }
  }

  // Get available slots for a specific room and date range
  async getAvailableSlots(roomId, startDate, endDate) {
    try {
      const slots = await BookingSlot.find({
        room: roomId,
        date: {
          $gte: new Date(startDate).setHours(0, 0, 0, 0),
          $lte: new Date(endDate).setHours(23, 59, 59, 999)
        },
        status: 'available',
        startTime: { $gt: new Date() } // Only future slots
      })
        .populate('room', 'name location capacity')
        .sort({ startTime: 1 });

      return slots;
    } catch (error) {
      console.error('❌ Error fetching available slots:', error);
      throw error;
    }
  }

  // Check if a time slot is available for booking
  async isTimeSlotAvailable(roomId, startTime, endTime) {
    try {
      const conflictingSlots = await BookingSlot.find({
        room: roomId,
        status: 'booked',
        $or: [
          // New booking starts during an existing booking
          {
            startTime: { $lte: startTime },
            endTime: { $gt: startTime }
          },
          // New booking ends during an existing booking
          {
            startTime: { $lt: endTime },
            endTime: { $gte: endTime }
          },
          // New booking completely contains an existing booking
          {
            startTime: { $gte: startTime },
            endTime: { $lte: endTime }
          }
        ]
      });

      return conflictingSlots.length === 0;
    } catch (error) {
      console.error('❌ Error checking slot availability:', error);
      throw error;
    }
  }

  // Get booking statistics for a room
  async getRoomBookingStats(roomId, startDate, endDate) {
    try {
      const totalSlots = await BookingSlot.countDocuments({
        room: roomId,
        date: {
          $gte: new Date(startDate).setHours(0, 0, 0, 0),
          $lte: new Date(endDate).setHours(23, 59, 59, 999)
        }
      });

      const bookedSlots = await BookingSlot.countDocuments({
        room: roomId,
        status: 'booked',
        date: {
          $gte: new Date(startDate).setHours(0, 0, 0, 0),
          $lte: new Date(endDate).setHours(23, 59, 59, 999)
        }
      });

      const availableSlots = await BookingSlot.countDocuments({
        room: roomId,
        status: 'available',
        date: {
          $gte: new Date(startDate).setHours(0, 0, 0, 0),
          $lte: new Date(endDate).setHours(23, 59, 59, 999)
        },
        startTime: { $gt: new Date() }
      });

      return {
        totalSlots,
        bookedSlots,
        availableSlots,
        utilizationRate: totalSlots > 0 ? (bookedSlots / totalSlots * 100).toFixed(2) : 0
      };

    } catch (error) {
      console.error('❌ Error fetching room booking stats:', error);
      throw error;
    }
  }

  // Update room availability cache for performance optimization
  async updateRoomAvailabilityCache(roomId, startTime, endTime, status) {
    try {
      console.log(`🔄 Updating room availability cache for room ${roomId}: ${status}`);
      
      // This could be implemented with Redis or MongoDB cache collection
      // For now, we'll update the room's analytics to reflect current usage
      const room = await MeetingRoom.findById(roomId);
      if (!room) return;

      // Update room analytics based on booking status
      if (status === 'booked') {
        const durationHours = (new Date(endTime) - new Date(startTime)) / (1000 * 60 * 60);
        room.analytics.totalBookings = (room.analytics.totalBookings || 0) + 1;
        room.analytics.totalHoursBooked = (room.analytics.totalHoursBooked || 0) + durationHours;
        room.analytics.lastBookedAt = new Date();
        
        // Calculate utilization rate (simple approximation)
        const totalPossibleHours = 10 * 30; // 10 hours per day * 30 days
        room.analytics.utilizationRate = Math.round((room.analytics.totalHoursBooked / totalPossibleHours) * 100);
        
        await room.save();
        
        console.log(`✅ Updated room analytics: ${room.analytics.totalBookings} bookings, ${room.analytics.totalHoursBooked}h total`);
      }
      
      return true;
    } catch (error) {
      console.error('❌ Error updating room availability cache:', error);
      // Don't throw error - this is optimization, not critical
      return false;
    }
  }

  // Advanced slot management: Check room-wide availability rules
  async checkRoomAvailabilityRules(roomId, startTime, endTime) {
    try {
      const room = await MeetingRoom.findById(roomId);
      if (!room) return { available: false, reason: 'Room not found' };

      const startDate = new Date(startTime);
      const dayOfWeek = startDate.toLocaleString('en-US', { weekday: 'long' }).toLowerCase();
      const operatingHours = room.availability.operatingHours[dayOfWeek];

      if (!operatingHours || !operatingHours.isOpen) {
        return { available: false, reason: `Room is closed on ${dayOfWeek}s` };
      }

      const startHour = startDate.getHours();
      const endHour = new Date(endTime).getHours();
      
      if (startHour < operatingHours.start || endHour > operatingHours.end) {
        return { 
          available: false, 
          reason: `Room operating hours: ${operatingHours.start}:00 - ${operatingHours.end}:00` 
        };
      }

      return { available: true, reason: 'Room is available during operating hours' };
      
    } catch (error) {
      console.error('❌ Error checking room availability rules:', error);
      return { available: false, reason: 'Error checking availability' };
    }
  }

  // Comprehensive booking validation with cross-day support
  async validateBookingSlots(roomId, startTime, endTime) {
    try {
      console.log(`🔍 Validating booking slots for room ${roomId} from ${startTime} to ${endTime}`);

      // Check room availability rules
      const availabilityCheck = await this.checkRoomAvailabilityRules(roomId, startTime, endTime);
      if (!availabilityCheck.available) {
        return { valid: false, reason: availabilityCheck.reason };
      }

      // Check for slot conflicts (using the same logic as isTimeSlotAvailable but more comprehensive)
      const isAvailable = await this.isTimeSlotAvailable(roomId, startTime, endTime);
      if (!isAvailable) {
        return { valid: false, reason: 'Time slot conflicts with existing booking' };
      }

      return { valid: true, reason: 'Booking slots are valid and available' };
      
    } catch (error) {
      console.error('❌ Error validating booking slots:', error);
      return { valid: false, reason: 'Error during validation' };
    }
  }
}

// Export singleton instance
const bookingSlotService = new BookingSlotService();
module.exports = bookingSlotService;
