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
  availability: {
    isActive: {
      type: Boolean,
      default: true
    },
    operatingHours: {
      monday: { start: String, end: String, isClosed: { type: Boolean, default: false } },
      tuesday: { start: String, end: String, isClosed: { type: Boolean, default: false } },
      wednesday: { start: String, end: String, isClosed: { type: Boolean, default: false } },
      thursday: { start: String, end: String, isClosed: { type: Boolean, default: false } },
      friday: { start: String, end: String, isClosed: { type: Boolean, default: false } },
      saturday: { start: String, end: String, isClosed: { type: Boolean, default: true } },
      sunday: { start: String, end: String, isClosed: { type: Boolean, default: true } }
    },
    timeSlotDuration: {
      type: Number, // in minutes
      default: 60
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
  const currentDay = now.toLocaleString('en-US', { weekday: 'long' }).toLowerCase().substring(0, 3); // mon, tue, etc.
  const daySchedule = this.availability.operatingHours[currentDay + 'day'];
  
  if (!daySchedule || daySchedule.isClosed) return false;
  
  const currentTime = now.getHours() * 60 + now.getMinutes();
  const [startHour, startMin] = daySchedule.start.split(':').map(Number);
  const [endHour, endMin] = daySchedule.end.split(':').map(Number);
  const startTime = startHour * 60 + startMin;
  const endTime = endHour * 60 + endMin;
  
  return currentTime >= startTime && currentTime <= endTime;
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

// Instance method to check availability for time slot
meetingRoomSchema.methods.isAvailableAt = function(dateTime, duration = 60) {
  if (!this.availability.isActive || this.status !== 'active') return false;
  
  const day = dateTime.toLocaleString('en-US', { weekday: 'long' }).toLowerCase().substring(0, 3) + 'day';
  const daySchedule = this.availability.operatingHours[day];
  
  if (!daySchedule || daySchedule.isClosed) return false;
  
  const requestTime = dateTime.getHours() * 60 + dateTime.getMinutes();
  const [startHour, startMin] = daySchedule.start.split(':').map(Number);
  const [endHour, endMin] = daySchedule.end.split(':').map(Number);
  const startTime = startHour * 60 + startMin;
  const endTime = endHour * 60 + endMin;
  
  const endRequestTime = requestTime + duration;
  
  return requestTime >= startTime && endRequestTime <= endTime;
};

// Instance method to get available time slots for a date
meetingRoomSchema.methods.getAvailableSlots = async function(date) {
  const Booking = require('./Booking');
  
  const dayName = date.toLocaleString('en-US', { weekday: 'long' }).toLowerCase().substring(0, 3) + 'day';
  const daySchedule = this.availability.operatingHours[dayName];
  
  if (!daySchedule || daySchedule.isClosed) return [];
  
  const [startHour, startMin] = daySchedule.start.split(':').map(Number);
  const [endHour, endMin] = daySchedule.end.split(':').map(Number);
  
  const slots = [];
  const slotDuration = this.availability.timeSlotDuration;
  const buffer = this.availability.bookingBuffer;
  
  // Generate all possible slots
  for (let time = startHour * 60 + startMin; time < endHour * 60 + endMin; time += slotDuration) {
    const slotStart = new Date(date);
    slotStart.setHours(Math.floor(time / 60), time % 60, 0, 0);
    
    const slotEnd = new Date(slotStart);
    slotEnd.setMinutes(slotEnd.getMinutes() + slotDuration);
    
    slots.push({
      start: slotStart,
      end: slotEnd,
      available: true
    });
  }
  
  // Check existing bookings
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);
  
  const bookings = await Booking.find({
    room: this._id,
    status: { $in: ['confirmed', 'pending'] },
    $or: [
      { startTime: { $gte: startOfDay, $lt: endOfDay } },
      { endTime: { $gt: startOfDay, $lte: endOfDay } },
      { startTime: { $lt: startOfDay }, endTime: { $gt: endOfDay } }
    ]
  });
  
  // Mark unavailable slots
  slots.forEach(slot => {
    bookings.forEach(booking => {
      const bookingStart = booking.startTime.getTime() - (buffer * 60000);
      const bookingEnd = booking.endTime.getTime() + (buffer * 60000);
      const slotStart = slot.start.getTime();
      const slotEnd = slot.end.getTime();
      
      if ((slotStart >= bookingStart && slotStart < bookingEnd) ||
          (slotEnd > bookingStart && slotEnd <= bookingEnd) ||
          (slotStart <= bookingStart && slotEnd >= bookingEnd)) {
        slot.available = false;
        slot.reason = 'Booked';
      }
    });
  });
  
  return slots;
};

// Instance method to update analytics
meetingRoomSchema.methods.updateAnalytics = function(bookingDuration) {
  this.analytics.totalBookings += 1;
  this.analytics.totalHoursBooked += (bookingDuration / 60);
  this.analytics.averageBookingDuration = this.analytics.totalHoursBooked / this.analytics.totalBookings * 60;
  this.analytics.lastBookedAt = new Date();
  
  return this.save();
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