const mongoose = require('mongoose');

const meetingRoomSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please provide room name'],
    trim: true,
    maxlength: [100, 'Name cannot be more than 100 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot be more than 500 characters']
  },
  capacity: {
    type: Number,
    required: [true, 'Please provide room capacity'],
    min: [1, 'Capacity must be at least 1'],
    max: [100, 'Capacity cannot exceed 100']
  },
  location: {
    building: {
      type: String,
      required: true,
      trim: true
    },
    floor: {
      type: String,
      required: true,
      trim: true
    },
    room: {
      type: String,
      required: true,
      trim: true
    },
    fullAddress: {
      type: String,
      trim: true
    }
  },
  amenities: [{
    name: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      trim: true
    },
    isAvailable: {
      type: Boolean,
      default: true
    }
  }],
  equipment: [{
    name: String,
    quantity: { type: Number, default: 1 },
    condition: {
      type: String,
      enum: ['excellent', 'good', 'fair', 'needs_repair'],
      default: 'good'
    }
  }],
  images: [{
    url: String,
    caption: String,
    isPrimary: { type: Boolean, default: false }
  }],
  // NEW: Built-in availability flags for instant access
  isAvailable: {
    type: Boolean,
    default: true,
    index: true // For fast queries
  },
  availabilityStatus: {
    type: String,
    enum: ['available', 'booked', 'maintenance', 'blocked'],
    default: 'available',
    index: true
  },
  currentBooking: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Booking',
    default: null
  },
  nextAvailableAt: {
    type: Date,
    default: null
  },
  availability: {
    isActive: {
      type: Boolean,
      default: true
    },
    // NEW: Flexible weekly schedule with multiple time slots per day
    weeklySchedule: {
      monday: [{
        from: { type: String, required: true }, // Format: "08:00"
        to: { type: String, required: true },   // Format: "11:00"
        isAvailable: { type: Boolean, default: true },
        _id: false
      }],
      tuesday: [{
        from: { type: String, required: true },
        to: { type: String, required: true },
        isAvailable: { type: Boolean, default: true },
        _id: false
      }],
      wednesday: [{
        from: { type: String, required: true },
        to: { type: String, required: true },
        isAvailable: { type: Boolean, default: true },
        _id: false
      }],
      thursday: [{
        from: { type: String, required: true },
        to: { type: String, required: true },
        isAvailable: { type: Boolean, default: true },
        _id: false
      }],
      friday: [{
        from: { type: String, required: true },
        to: { type: String, required: true },
        isAvailable: { type: Boolean, default: true },
        _id: false
      }],
      saturday: [{
        from: { type: String, required: true },
        to: { type: String, required: true },
        isAvailable: { type: Boolean, default: true },
        _id: false
      }],
      sunday: [{
        from: { type: String, required: true },
        to: { type: String, required: true },
        isAvailable: { type: Boolean, default: true },
        _id: false
      }]
    },
    // Dynamic availability updates based on bookings
    dailyAvailability: [{
      date: { type: Date, required: true }, // Specific date
      timeSlots: [{
        from: { type: String, required: true },
        to: { type: String, required: true },
        isAvailable: { type: Boolean, default: true },
        bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
        reason: { type: String, default: null }, // 'booked', 'maintenance', etc.
        _id: false
      }],
      _id: false
    }],
    timeSlotDuration: {
      type: Number, // in minutes
      default: 30
    },
    minBookingDuration: {
      type: Number, // in minutes
      default: 30
    },
    maxBookingDuration: {
      type: Number, // in minutes
      default: 480 // 8 hours
    },
    advanceBookingLimit: {
      type: Number, // in days
      default: 30
    },
    bookingBuffer: {
      type: Number, // minutes between bookings
      default: 15
    }
  },
  bookingRules: {
    requiresApproval: {
      type: Boolean,
      default: false
    },
    approvers: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }],
    allowedDepartments: [{
      type: String,
      trim: true
    }],
    restrictedTo: {
      type: String,
      enum: ['all', 'employees_only', 'management_only', 'specific_departments'],
      default: 'employees_only'
    },
    maxBookingsPerUser: {
      perDay: { type: Number, default: 3 },
      perWeek: { type: Number, default: 10 },
      perMonth: { type: Number, default: 40 }
    },
    cancellationPolicy: {
      allowCancellation: { type: Boolean, default: true },
      cancellationDeadline: { type: Number, default: 60 }, // minutes before meeting
      allowRescheduling: { type: Boolean, default: true }
    }
  },
  pricing: {
    isChargeable: {
      type: Boolean,
      default: false
    },
    ratePerHour: {
      type: Number,
      default: 0
    },
    currency: {
      type: String,
      default: 'USD'
    },
    extraCharges: [{
      name: String,
      amount: Number,
      isOptional: Boolean
    }]
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'maintenance', 'renovation'],
    default: 'active'
  },
  priority: {
    type: Number,
    default: 1,
    min: 1,
    max: 10
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  analytics: {
    totalBookings: { type: Number, default: 0 },
    totalHoursBooked: { type: Number, default: 0 },
    averageBookingDuration: { type: Number, default: 0 },
    utilizationRate: { type: Number, default: 0 }, // percentage
    lastBookedAt: { type: Date, default: null },
    popularTimeSlots: [{
      hour: Number,
      bookingCount: Number
    }],
    monthlyStats: [{
      month: String,
      year: Number,
      bookings: Number,
      hours: Number,
      utilization: Number
    }]
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for full location
meetingRoomSchema.virtual('fullLocation').get(function() {
  return `${this.location.building}, ${this.location.floor}, ${this.location.room}`;
});

// Virtual for primary image
meetingRoomSchema.virtual('primaryImage').get(function() {
  if (!this.images || !Array.isArray(this.images)) return null;
  const primary = this.images.find(img => img.isPrimary);
  return primary || (this.images.length > 0 ? this.images[0] : null);
});

// Virtual for available amenities
meetingRoomSchema.virtual('availableAmenities').get(function() {
  if (!this.amenities || !Array.isArray(this.amenities)) return [];
  return this.amenities.filter(amenity => amenity.isAvailable);
});

// Virtual for working equipment
meetingRoomSchema.virtual('workingEquipment').get(function() {
  if (!this.equipment || !Array.isArray(this.equipment)) return [];
  return this.equipment.filter(eq => eq.condition !== 'needs_repair');
});

// Virtual for is currently available
meetingRoomSchema.virtual('isCurrentlyAvailable').get(function() {
  if (!this.availability.isActive || this.status !== 'active') return false;
  
  const now = new Date();
  const currentDay = now.toLocaleString('en-US', { weekday: 'long' }).toLowerCase(); // monday, tuesday, etc.
  const currentTime = now.getHours() * 60 + now.getMinutes();
  
  // Check weekly schedule for current day
  const daySchedule = this.availability.weeklySchedule[currentDay];
  if (!daySchedule || daySchedule.length === 0) return false;
  
  // Check if current time falls within any available slot
  for (const slot of daySchedule) {
    if (!slot.isAvailable) continue;
    
    const [startHour, startMin] = slot.from.split(':').map(Number);
    const [endHour, endMin] = slot.to.split(':').map(Number);
    const startTime = startHour * 60 + startMin;
    const endTime = endHour * 60 + endMin;
    
    if (currentTime >= startTime && currentTime <= endTime) {
      // Also check if this specific time isn't blocked by dailyAvailability
      const todayString = now.toISOString().split('T')[0];
      const todayAvailability = this.availability.dailyAvailability.find(
        day => day.date.toISOString().split('T')[0] === todayString
      );
      
      if (todayAvailability) {
        // Check if current time is in any unavailable slot for today
        const currentTimeStr = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
        const blockedSlot = todayAvailability.timeSlots.find(slot => {
          if (slot.isAvailable) return false;
          const [slotStartHour, slotStartMin] = slot.from.split(':').map(Number);
          const [slotEndHour, slotEndMin] = slot.to.split(':').map(Number);
          const slotStartTime = slotStartHour * 60 + slotStartMin;
          const slotEndTime = slotEndHour * 60 + slotEndMin;
          return currentTime >= slotStartTime && currentTime <= slotEndTime;
        });
        
        if (blockedSlot) continue; // This slot is blocked for today
      }
      
      return true; // Found an available slot
    }
  }
  
  return false;
});

// Indexes
meetingRoomSchema.index({ status: 1, 'availability.isActive': 1, priority: -1 });
meetingRoomSchema.index({ capacity: 1, status: 1 });
meetingRoomSchema.index({ 'location.building': 1, 'location.floor': 1 });
meetingRoomSchema.index({ 'bookingRules.allowedDepartments': 1 });
meetingRoomSchema.index({ createdBy: 1 });

// Text index for search
meetingRoomSchema.index({ 
  name: 'text', 
  description: 'text', 
  'location.building': 'text',
  'location.floor': 'text',
  'amenities.name': 'text'
});

// Instance method to check availability for time slot with flexible schedule
meetingRoomSchema.methods.isAvailableAt = function(dateTime, duration = 60) {
  if (!this.availability.isActive || this.status !== 'active') return false;
  
  const day = dateTime.toLocaleString('en-US', { weekday: 'long' }).toLowerCase();
  const daySchedule = this.availability.weeklySchedule[day];
  
  if (!daySchedule || daySchedule.length === 0) return false;
  
  const requestTime = dateTime.getHours() * 60 + dateTime.getMinutes();
  const endRequestTime = requestTime + duration;
  
  // Check if the requested time slot fits within any weekly schedule slot
  const fitsInWeeklySchedule = daySchedule.some(slot => {
    if (!slot.isAvailable) return false;
    
    const [startHour, startMin] = slot.from.split(':').map(Number);
    const [endHour, endMin] = slot.to.split(':').map(Number);
    const startTime = startHour * 60 + startMin;
    const endTime = endHour * 60 + endMin;
    
    return requestTime >= startTime && endRequestTime <= endTime;
  });
  
  if (!fitsInWeeklySchedule) return false;
  
  // Check if this specific date and time is blocked in dailyAvailability
  const dateString = dateTime.toISOString().split('T')[0];
  const dayAvailability = this.availability.dailyAvailability.find(
    day => day.date.toISOString().split('T')[0] === dateString
  );
  
  if (dayAvailability) {
    // Check if any part of the requested time overlaps with blocked slots
    const hasConflict = dayAvailability.timeSlots.some(slot => {
      if (slot.isAvailable) return false;
      
      const [slotStartHour, slotStartMin] = slot.from.split(':').map(Number);
      const [slotEndHour, slotEndMin] = slot.to.split(':').map(Number);
      const slotStartTime = slotStartHour * 60 + slotStartMin;
      const slotEndTime = slotEndHour * 60 + slotEndMin;
      
      // Check for overlap
      return !(endRequestTime <= slotStartTime || requestTime >= slotEndTime);
    });
    
    if (hasConflict) return false;
  }
  
  return true;
};

// Instance method to get available time slots for a date with flexible schedule
meetingRoomSchema.methods.getAvailableSlots = async function(date) {
  const Booking = require('./Booking');
  
  const dayName = date.toLocaleString('en-US', { weekday: 'long' }).toLowerCase();
  const daySchedule = this.availability.weeklySchedule[dayName];
  
  if (!daySchedule || daySchedule.length === 0) return [];
  
  const slots = [];
  const slotDuration = this.availability.timeSlotDuration;
  const buffer = this.availability.bookingBuffer;
  
  // Generate slots from each available time range in the weekly schedule
  daySchedule.forEach(timeRange => {
    if (!timeRange.isAvailable) return;
    
    const [startHour, startMin] = timeRange.from.split(':').map(Number);
    const [endHour, endMin] = timeRange.to.split(':').map(Number);
    
    // Generate slots within this time range
    for (let time = startHour * 60 + startMin; time < endHour * 60 + endMin; time += slotDuration) {
      const slotStart = new Date(date);
      slotStart.setHours(Math.floor(time / 60), time % 60, 0, 0);
      
      const slotEnd = new Date(slotStart);
      slotEnd.setMinutes(slotEnd.getMinutes() + slotDuration);
      
      // Make sure slot doesn't exceed the time range
      const rangeEnd = new Date(date);
      rangeEnd.setHours(endHour, endMin, 0, 0);
      
      if (slotEnd <= rangeEnd) {
        slots.push({
          start: slotStart,
          end: slotEnd,
          available: true,
          timeRange: `${timeRange.from}-${timeRange.to}`
        });
      }
    }
  });
  
  // Check existing bookings
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);
  
  const bookings = await Booking.find({
    $or: [
      { room: this._id },
      { roomId: this._id }
    ],
    status: { $in: ['confirmed', 'pending'] },
    $or: [
      { startTime: { $gte: startOfDay, $lt: endOfDay } },
      { start: { $gte: startOfDay, $lt: endOfDay } },
      { endTime: { $gt: startOfDay, $lte: endOfDay } },
      { end: { $gt: startOfDay, $lte: endOfDay } },
      { 
        $and: [
          { $or: [{ startTime: { $lt: startOfDay } }, { start: { $lt: startOfDay } }] },
          { $or: [{ endTime: { $gt: endOfDay } }, { end: { $gt: endOfDay } }] }
        ]
      }
    ]
  });
  
  // Check dailyAvailability for this specific date
  const dateString = date.toISOString().split('T')[0];
  const dayAvailability = this.availability.dailyAvailability.find(
    day => day.date.toISOString().split('T')[0] === dateString
  );
  
  // Mark unavailable slots
  slots.forEach(slot => {
    // Check bookings
    bookings.forEach(booking => {
      const bookingStart = booking.startTime || booking.start;
      const bookingEnd = booking.endTime || booking.end;
      const bookingStartTime = bookingStart.getTime() - (buffer * 60000);
      const bookingEndTime = bookingEnd.getTime() + (buffer * 60000);
      const slotStartTime = slot.start.getTime();
      const slotEndTime = slot.end.getTime();
      
      if ((slotStartTime >= bookingStartTime && slotStartTime < bookingEndTime) ||
          (slotEndTime > bookingStartTime && slotEndTime <= bookingEndTime) ||
          (slotStartTime <= bookingStartTime && slotEndTime >= bookingEndTime)) {
        slot.available = false;
        slot.reason = 'Booked';
        slot.bookingId = booking._id;
      }
    });
    
    // Check dailyAvailability blocks
    if (dayAvailability) {
      dayAvailability.timeSlots.forEach(blockedSlot => {
        if (blockedSlot.isAvailable) return;
        
        const [blockStartHour, blockStartMin] = blockedSlot.from.split(':').map(Number);
        const [blockEndHour, blockEndMin] = blockedSlot.to.split(':').map(Number);
        
        const blockStart = new Date(date);
        blockStart.setHours(blockStartHour, blockStartMin, 0, 0);
        const blockEnd = new Date(date);
        blockEnd.setHours(blockEndHour, blockEndMin, 0, 0);
        
        const blockStartTime = blockStart.getTime();
        const blockEndTime = blockEnd.getTime();
        const slotStartTime = slot.start.getTime();
        const slotEndTime = slot.end.getTime();
        
        if ((slotStartTime >= blockStartTime && slotStartTime < blockEndTime) ||
            (slotEndTime > blockStartTime && slotEndTime <= blockEndTime) ||
            (slotStartTime <= blockStartTime && slotEndTime >= blockEndTime)) {
          slot.available = false;
          slot.reason = blockedSlot.reason || 'Unavailable';
          if (blockedSlot.bookingId) slot.bookingId = blockedSlot.bookingId;
        }
      });
    }
  });
  
  return slots.sort((a, b) => a.start.getTime() - b.start.getTime());
};

// Instance method to update analytics
meetingRoomSchema.methods.updateAnalytics = function(bookingDuration) {
  this.analytics.totalBookings += 1;
  this.analytics.totalHoursBooked += (bookingDuration / 60);
  this.analytics.averageBookingDuration = this.analytics.totalHoursBooked / this.analytics.totalBookings * 60;
  this.analytics.lastBookedAt = new Date();
  
  return this.save();
};

// NEW: Instance method to block time slot when booking is made
meetingRoomSchema.methods.blockTimeSlot = function(date, fromTime, toTime, bookingId, reason = 'booked') {
  const dateObj = new Date(date);
  const dateString = dateObj.toISOString().split('T')[0];
  
  // Find or create daily availability entry
  let dayAvailability = this.availability.dailyAvailability.find(
    day => day.date.toISOString().split('T')[0] === dateString
  );
  
  if (!dayAvailability) {
    dayAvailability = {
      date: dateObj,
      timeSlots: []
    };
    this.availability.dailyAvailability.push(dayAvailability);
  }
  
  // Add or update the blocked time slot
  const existingSlotIndex = dayAvailability.timeSlots.findIndex(slot => 
    slot.from === fromTime && slot.to === toTime
  );
  
  if (existingSlotIndex >= 0) {
    // Update existing slot
    dayAvailability.timeSlots[existingSlotIndex].isAvailable = false;
    dayAvailability.timeSlots[existingSlotIndex].bookingId = bookingId;
    dayAvailability.timeSlots[existingSlotIndex].reason = reason;
  } else {
    // Add new blocked slot
    dayAvailability.timeSlots.push({
      from: fromTime,
      to: toTime,
      isAvailable: false,
      bookingId: bookingId,
      reason: reason
    });
  }
  
  // Sort time slots
  dayAvailability.timeSlots.sort((a, b) => {
    const [aHour, aMin] = a.from.split(':').map(Number);
    const [bHour, bMin] = b.from.split(':').map(Number);
    return (aHour * 60 + aMin) - (bHour * 60 + bMin);
  });
  
  return this.save();
};

// NEW: Instance method to unblock time slot when booking is cancelled
meetingRoomSchema.methods.unblockTimeSlot = function(date, fromTime, toTime, bookingId) {
  const dateString = new Date(date).toISOString().split('T')[0];
  
  const dayAvailability = this.availability.dailyAvailability.find(
    day => day.date.toISOString().split('T')[0] === dateString
  );
  
  if (!dayAvailability) return this.save();
  
  // Remove the blocked time slot
  dayAvailability.timeSlots = dayAvailability.timeSlots.filter(slot => 
    !(slot.from === fromTime && slot.to === toTime && slot.bookingId?.toString() === bookingId?.toString())
  );
  
  // Clean up empty daily availability entries
  if (dayAvailability.timeSlots.length === 0) {
    this.availability.dailyAvailability = this.availability.dailyAvailability.filter(
      day => day.date.toISOString().split('T')[0] !== dateString
    );
  }
  
  return this.save();
};

// NEW: Instance method to get blocked time slots for a date
meetingRoomSchema.methods.getBlockedSlots = function(date) {
  const dateString = new Date(date).toISOString().split('T')[0];
  
  const dayAvailability = this.availability.dailyAvailability.find(
    day => day.date.toISOString().split('T')[0] === dateString
  );
  
  if (!dayAvailability) return [];
  
  return dayAvailability.timeSlots
    .filter(slot => !slot.isAvailable)
    .map(slot => ({
      from: slot.from,
      to: slot.to,
      reason: slot.reason,
      bookingId: slot.bookingId
    }));
};

// NEW: Instance method to check if a specific time slot is available
meetingRoomSchema.methods.isTimeSlotAvailable = function(date, fromTime, toTime) {
  const dateTime = new Date(date + 'T' + fromTime + ':00');
  const [hours, minutes] = toTime.split(':').map(Number);
  const duration = (hours * 60 + minutes) - (dateTime.getHours() * 60 + dateTime.getMinutes());
  
  return this.isAvailableAt(dateTime, duration);
};

// Static method to get available rooms
meetingRoomSchema.statics.getAvailable = function(options = {}) {
  const {
    capacity = null,
    amenities = [],
    building = null,
    floor = null,
    date = null,
    startTime = null,
    duration = 60,
    department = null,
    limit = 20,
    skip = 0
  } = options;
  
  const query = {
    status: 'active',
    'availability.isActive': true
  };
  
  if (capacity) query.capacity = { $gte: capacity };
  if (building) query['location.building'] = building;
  if (floor) query['location.floor'] = floor;
  if (department) {
    query.$or = [
      { 'bookingRules.restrictedTo': 'all' },
      { 'bookingRules.allowedDepartments': { $size: 0 } },
      { 'bookingRules.allowedDepartments': department }
    ];
  }
  if (amenities.length > 0) {
    query['amenities.name'] = { $in: amenities };
  }
  
  return this.find(query)
    .populate('createdBy', 'name profile.department')
    .sort({ priority: -1, capacity: 1 })
    .limit(limit)
    .skip(skip);
};

// Static method for search
meetingRoomSchema.statics.search = function(searchTerm, options = {}) {
  const { limit = 20, skip = 0 } = options;
  
  return this.find({
    $text: { $search: searchTerm },
    status: 'active',
    'availability.isActive': true
  })
    .populate('createdBy', 'name')
    .sort({ score: { $meta: 'textScore' }, priority: -1 })
    .limit(limit)
    .skip(skip);
};

module.exports = mongoose.model('MeetingRoom', meetingRoomSchema);