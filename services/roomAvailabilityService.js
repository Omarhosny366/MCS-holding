const MeetingRoom = require('../models/MeetingRoom');
const Booking = require('../models/Booking');
const { v4: uuidv4 } = require('uuid');

class RoomAvailabilityService {
  constructor() {
    // Clean up expired locks every 2 minutes
    this.cleanupInterval = setInterval(() => {
      this.cleanupExpiredLocks();
    }, 2 * 60 * 1000);
  }

  /**
   * Generate a unique lock ID for a booking attempt
   */
  generateLockId() {
    return `lock_${uuidv4()}_${Date.now()}`;
  }

  /**
   * Find room by ID using MeetingRoom model
   */
  async findRoomById(roomId) {
    try {
      const room = await MeetingRoom.findById(roomId);
      if (room) {
        return { room, isNewModel: false }; // Using MeetingRoom model
      }
      return { room: null, isNewModel: null };
    } catch (error) {
      console.error(`❌ Error finding room ${roomId}:`, error);
      return { room: null, isNewModel: null };
    }
  }

  /**
   * Update room availability - using MeetingRoom model
   */
  async updateRoomAvailability(roomId, date, timeSlot, durationMinutes) {
    const { room } = await this.findRoomById(roomId);
    
    if (!room) {
      throw new Error('Room not found');
    }
    
    // For MeetingRoom model, the availability is handled by the booking creation
    // The booking record itself makes the room unavailable for that time slot
    console.log(`📝 Room "${room.name}" marked as unavailable for ${timeSlot} on ${date.toISOString().split('T')[0]} (${durationMinutes}min)`);
    console.log('   ✅ Availability managed by booking records in database');
    
    return true;
  }

  /**
   * Check real-time availability and lock room if available
   * This is the main method called when user selects a room
   */
  async checkAndLockAvailability(roomId, date, timeSlot, durationMinutes, lockId = null) {
    try {
      // Generate lock ID if not provided
      if (!lockId) {
        lockId = this.generateLockId();
      }

      console.log(`🔐 Checking and locking availability for room ${roomId} at ${timeSlot} on ${date.toISOString().split('T')[0]} (Duration: ${durationMinutes}min, Lock ID: ${lockId})`);

      const room = await Room.findActiveById(roomId);
      if (!room) {
        throw new Error('Room not found or inactive');
      }

      // Check real-time availability
      const availabilityCheck = await room.checkRealTimeAvailability(date, timeSlot, durationMinutes, lockId);
      
      if (!availabilityCheck.available) {
        console.log(`❌ Room not available: ${availabilityCheck.reason}`);
        return {
          available: false,
          reason: availabilityCheck.reason,
          lockId: null,
          conflictingBooking: availabilityCheck.conflictingBooking
        };
      }

      // If available, lock the room for this booking attempt
      try {
        const lockResult = await room.lockTimeSlot(date, timeSlot, lockId, durationMinutes);
        console.log(`✅ Room locked successfully until ${lockResult.expiresAt}`);
        
        return {
          available: true,
          reason: 'Room is available and locked',
          lockId: lockId,
          expiresAt: lockResult.expiresAt
        };
      } catch (lockError) {
        console.log(`❌ Failed to lock room: ${lockError.message}`);
        return {
          available: false,
          reason: lockError.message,
          lockId: null
        };
      }

    } catch (error) {
      console.error('❌ Error checking and locking availability:', error);
      throw new Error(`Availability check failed: ${error.message}`);
    }
  }

  /**
   * Confirm booking and make room unavailable
   * This is called when the booking is successfully saved to database
   */
  async confirmBookingAndUpdateAvailability(roomId, date, timeSlot, durationMinutes, lockId) {
    try {
      console.log(`✅ Confirming booking and updating availability for room ${roomId} at ${timeSlot} on ${date.toISOString().split('T')[0]} (Lock ID: ${lockId})`);

      const { room, isNewModel } = await this.findRoomById(roomId);
      if (!room) {
        throw new Error('Room not found or inactive');
      }

      // Update room availability using the appropriate method
      await this.updateRoomAvailability(roomId, date, timeSlot, durationMinutes);

      // Unlock the room if using new model (since booking is confirmed)
      if (isNewModel && lockId && room.unlockTimeSlot) {
        await room.unlockTimeSlot(lockId);
        console.log(`🔓 Room unlocked after booking confirmation`);
      } else if (lockId) {
        console.log(`📝 Note: Lock release not available for MeetingRoom model`);
      }

      console.log(`✅ Room availability updated for confirmed booking`);

      return {
        success: true,
        message: 'Room availability updated successfully'
      };

    } catch (error) {
      console.error('❌ Error confirming booking availability:', error);
      throw new Error(`Failed to update room availability: ${error.message}`);
    }
  }

  /**
   * Release lock when booking fails or is cancelled
   */
  async releaseLock(roomId, lockId) {
    try {
      console.log(`🔓 Releasing lock ${lockId} for room ${roomId}`);

      const room = await Room.findActiveById(roomId);
      if (room) {
        await room.unlockTimeSlot(lockId);
        console.log(`✅ Lock released successfully`);
      }

      return { success: true, message: 'Lock released successfully' };

    } catch (error) {
      console.error('❌ Error releasing lock:', error);
      // Don't throw error, just log it (locks will expire anyway)
      return { success: false, message: error.message };
    }
  }

  /**
   * Get available rooms for a specific date and time slot
   * This includes real-time availability checking
   */
  async getAvailableRooms(date, timeSlot, durationMinutes = 60) {
    try {
      console.log(`🔍 Getting available rooms for ${timeSlot} on ${date.toISOString().split('T')[0]} (Duration: ${durationMinutes}min)`);

      const allRooms = await Room.getActive();
      const availableRooms = [];

      for (const room of allRooms) {
        const availabilityCheck = await room.checkRealTimeAvailability(date, timeSlot, durationMinutes);
        
        if (availabilityCheck.available) {
          availableRooms.push({
            id: room._id,
            name: room.name,
            location: room.location,
            capacity: room.capacity,
            available: true,
            reason: availabilityCheck.reason
          });
        } else {
          // Still include unavailable rooms but mark them
          availableRooms.push({
            id: room._id,
            name: room.name,
            location: room.location,
            capacity: room.capacity,
            available: false,
            reason: availabilityCheck.reason,
            conflictingBooking: availabilityCheck.conflictingBooking
          });
        }
      }

      console.log(`✅ Found ${availableRooms.filter(r => r.available).length} available rooms out of ${allRooms.length}`);

      return availableRooms;

    } catch (error) {
      console.error('❌ Error getting available rooms:', error);
      throw new Error(`Failed to get available rooms: ${error.message}`);
    }
  }

  /**
   * Get room availability for a full day (array of time slots with flags)
   */
  async getRoomDayAvailability(roomId, date) {
    try {
      console.log(`📅 Getting day availability for room ${roomId} on ${date.toISOString().split('T')[0]}`);

      const room = await Room.findActiveById(roomId);
      if (!room) {
        throw new Error('Room not found or inactive');
      }

      const slots = await room.getAvailabilityForDate(date);
      
      // Add real-time availability check for each slot
      const slotsWithRealTimeStatus = [];
      
      for (const slot of slots) {
        const realTimeCheck = await room.checkRealTimeAvailability(date, slot.time, 60); // Check for 1-hour duration
        
        slotsWithRealTimeStatus.push({
          time: slot.time,
          available: realTimeCheck.available,
          reason: realTimeCheck.reason,
          isLocked: room.availabilityCache.lockInfo.isLocked && 
                   room.availabilityCache.lockInfo.lockedTimeSlot === slot.time &&
                   room.availabilityCache.lockInfo.lockedDate === date.toISOString().split('T')[0],
          conflictingBooking: realTimeCheck.conflictingBooking || null
        });
      }

      console.log(`✅ Retrieved availability for ${slotsWithRealTimeStatus.length} time slots`);

      return slotsWithRealTimeStatus;

    } catch (error) {
      console.error('❌ Error getting room day availability:', error);
      throw new Error(`Failed to get room day availability: ${error.message}`);
    }
  }

  /**
   * Clean up expired locks across all rooms
   */
  async cleanupExpiredLocks() {
    try {
      console.log('🧹 Cleaning up expired locks...');
      await Room.clearAllExpiredLocks();
      console.log('✅ Expired locks cleaned up');
    } catch (error) {
      console.error('❌ Error cleaning up expired locks:', error);
    }
  }

  /**
   * Emergency unlock - force unlock all locks (use with caution)
   */
  async emergencyUnlockAll() {
    try {
      console.log('🚨 Emergency unlock - releasing all locks');
      
      await Room.updateMany(
        { 'availabilityCache.lockInfo.isLocked': true },
        {
          $set: {
            'availabilityCache.lockInfo.isLocked': false,
            'availabilityCache.lockInfo.lockedBy': null,
            'availabilityCache.lockInfo.lockedAt': null,
            'availabilityCache.lockInfo.lockExpiry': null,
            'availabilityCache.lockInfo.lockedTimeSlot': null,
            'availabilityCache.lockInfo.lockedDate': null,
            'availabilityCache.lastUpdated': new Date()
          }
        }
      );

      console.log('✅ Emergency unlock completed');
      return { success: true, message: 'All locks released' };

    } catch (error) {
      console.error('❌ Error in emergency unlock:', error);
      throw new Error(`Emergency unlock failed: ${error.message}`);
    }
  }

  /**
   * Get lock status for a specific room and time
   */
  async getLockStatus(roomId, date, timeSlot) {
    try {
      const room = await Room.findActiveById(roomId);
      if (!room) {
        return { isLocked: false, reason: 'Room not found' };
      }

      await room.clearExpiredLocks();

      const lock = room.availabilityCache.lockInfo;
      const dateStr = date.toISOString().split('T')[0];

      if (lock.isLocked && lock.lockedDate === dateStr && lock.lockedTimeSlot === timeSlot) {
        return {
          isLocked: true,
          lockedBy: lock.lockedBy,
          lockedAt: lock.lockedAt,
          expiresAt: lock.lockExpiry,
          reason: 'Room is locked by another booking attempt'
        };
      }

      return { isLocked: false, reason: 'Room is not locked' };

    } catch (error) {
      console.error('❌ Error getting lock status:', error);
      return { isLocked: false, reason: 'Error checking lock status' };
    }
  }

  /**
   * Cleanup method to clear the interval when shutting down
   */
  shutdown() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }
}

// Create singleton instance
const roomAvailabilityService = new RoomAvailabilityService();

// Graceful shutdown
process.on('SIGINT', () => {
  roomAvailabilityService.shutdown();
});

process.on('SIGTERM', () => {
  roomAvailabilityService.shutdown();
});

module.exports = roomAvailabilityService;
