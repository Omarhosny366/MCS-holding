import { apiRequest } from './api';

// Booking Service
class BookingService {
  // Get available booking slots for a specific date
  async getAvailableSlots(date, roomId = null) {
    try {
      const params = new URLSearchParams({ date: date.toISOString().split('T')[0] });
      if (roomId) params.append('roomId', roomId);
      
      const response = await apiRequest.get(`/booking-slots/available?${params}`);
      return response;
    } catch (error) {
      console.error('Error fetching available slots:', error);
      throw error;
    }
  }

  // Get all booking slots for a specific date
  async getSlotsByDate(date, roomId = null, status = null) {
    try {
      const dateStr = date.toISOString().split('T')[0];
      const params = new URLSearchParams();
      if (roomId) params.append('roomId', roomId);
      if (status) params.append('status', status);
      
      const response = await apiRequest.get(`/booking-slots/date/${dateStr}${params.toString() ? '?' + params : ''}`);
      return response;
    } catch (error) {
      console.error('Error fetching slots by date:', error);
      throw error;
    }
  }

  // Get all meeting rooms
  async getMeetingRooms(options = {}) {
    try {
      const params = new URLSearchParams();
      Object.keys(options).forEach(key => {
        if (options[key] !== null && options[key] !== undefined) {
          params.append(key, options[key]);
        }
      });
      
      const response = await apiRequest.get(`/bookings/rooms${params.toString() ? '?' + params : ''}`);
      return response;
    } catch (error) {
      console.error('Error fetching meeting rooms:', error);
      throw error;
    }
  }

  // Book a specific slot
  async bookSlot(slotId, bookingDetails) {
    try {
      const response = await apiRequest.post(`/booking-slots/${slotId}/book`, bookingDetails);
      return response;
    } catch (error) {
      console.error('Error booking slot:', error);
      throw error;
    }
  }

  // Create a new booking (direct booking without using slots)
  async createBooking(bookingData) {
    try {
      const response = await apiRequest.post('/bookings', bookingData);
      return response;
    } catch (error) {
      console.error('Error creating booking:', error);
      throw error;
    }
  }

  // Get user's bookings
  async getUserBookings(userId = null) {
    try {
      const url = userId ? `/bookings/user/${userId}` : '/bookings/my';
      const response = await apiRequest.get(url);
      return response;
    } catch (error) {
      console.error('Error fetching user bookings:', error);
      throw error;
    }
  }

  // Cancel a booking
  async cancelBooking(bookingId, reason = '') {
    try {
      const response = await apiRequest.put(`/bookings/${bookingId}/cancel`, { reason });
      return response;
    } catch (error) {
      console.error('Error canceling booking:', error);
      throw error;
    }
  }

  // Generate time slots (helper function for frontend)
  generateTimeSlots(startHour = 8, endHour = 18, duration = 30) {
    const slots = [];
    for (let hour = startHour; hour < endHour; hour++) {
      for (let minute = 0; minute < 60; minute += duration) {
        const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        slots.push(timeString);
      }
    }
    return slots;
  }

  // Format time slot for display
  formatTimeSlot(timeSlot) {
    if (typeof timeSlot === 'string') {
      const [hours, minutes] = timeSlot.split(':');
      const hour12 = parseInt(hours) > 12 ? parseInt(hours) - 12 : parseInt(hours);
      const ampm = parseInt(hours) >= 12 ? 'PM' : 'AM';
      const displayHour = hour12 === 0 ? 12 : hour12;
      return `${displayHour}:${minutes} ${ampm}`;
    }
    return timeSlot;
  }

  // Check if a time slot is available
  isSlotAvailable(timeSlot, bookings, rooms) {
    if (!timeSlot || !rooms || rooms.length === 0) return false;
    
    const conflictingBookings = bookings.filter(booking => 
      booking.timeSlot === timeSlot || 
      (booking.startTime && booking.endTime && 
       this.isTimeInRange(timeSlot, booking.startTime, booking.endTime))
    );
    
    return conflictingBookings.length < rooms.length;
  }

  // Helper function to check if time is in range
  isTimeInRange(timeSlot, startTime, endTime) {
    const [hours, minutes] = timeSlot.split(':').map(Number);
    const slotTime = hours * 60 + minutes;
    
    const startDate = new Date(startTime);
    const endDate = new Date(endTime);
    
    const startMinutes = startDate.getHours() * 60 + startDate.getMinutes();
    const endMinutes = endDate.getHours() * 60 + endDate.getMinutes();
    
    return slotTime >= startMinutes && slotTime < endMinutes;
  }
}

export default new BookingService();