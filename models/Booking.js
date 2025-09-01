const mongoose = require('mongoose');

// Simplified Booking schema according to new specifications
const bookingSchema = new mongoose.Schema({
  roomId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MeetingRoom',
    required: true,
    index: true
  },
  title: {
    type: String,
    required: [true, 'Please provide meeting title'],
    trim: true,
    maxlength: [200, 'Title cannot be more than 200 characters']
  },
  organizerUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  inviteeUserIds: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  start: {
    type: Date,
    required: true,
    index: true
  },
  end: {
    type: Date,
    required: true,
    index: true
  },
  durationMinutes: {
    type: Number,
    required: true,
    enum: [30, 60, 90, 120], // Only allowed durations
    validate: {
      validator: function(v) {
        return [30, 60, 90, 120].includes(v);
      },
      message: 'Duration must be 30, 60, 90, or 120 minutes'
    }
  },
  status: {
    type: String,
    enum: ['confirmed', 'cancelled'],
    default: 'confirmed',
    index: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Compound indexes for efficient queries
bookingSchema.index({ roomId: 1, start: 1, end: 1 });
bookingSchema.index({ start: 1, end: 1 });
bookingSchema.index({ organizerUserId: 1, start: 1 });

// Validation middleware
bookingSchema.pre('save', function(next) {
  // Validate time slot
  if (this.start >= this.end) {
    return next(new Error('End time must be after start time'));
  }
  
  // Validate that start time is on 30-minute boundary
  const startMinutes = this.start.getMinutes();
  if (startMinutes % 30 !== 0) {
    return next(new Error('Start time must be on a 30-minute boundary (e.g., :00 or :30)'));
  }
  
  // Validate duration matches calculated duration
  const calculatedDuration = (this.end - this.start) / (1000 * 60);
  if (Math.abs(calculatedDuration - this.durationMinutes) > 1) {
    return next(new Error('Duration does not match start and end times'));
  }
  
  // Validate booking is not in the past (for new bookings)
  if (this.isNew && this.start < new Date()) {
    return next(new Error('Cannot book a time slot in the past'));
  }
  
  // Validate no midnight crossing
  const startDate = new Date(this.start).setHours(0, 0, 0, 0);
  const endDate = new Date(this.end).setHours(0, 0, 0, 0);
  if (startDate !== endDate) {
    return next(new Error('Bookings cannot cross midnight'));
  }
  
  next();
});

// Static method to check for conflicts
bookingSchema.statics.findConflicts = function(roomId, start, end, excludeId = null) {
  const query = {
    roomId: roomId,
    status: 'confirmed',
    $or: [
      {
        start: { $lt: end },
        end: { $gt: start }
      }
    ]
  };
  
  if (excludeId) {
    query._id = { $ne: excludeId };
  }
  
  return this.find(query);
};

// Static method to get bookings for a date range
bookingSchema.statics.getBookingsForDateRange = function(startDate, endDate, roomId = null) {
  const query = {
    status: 'confirmed',
    start: { $gte: startDate, $lt: endDate }
  };
  
  if (roomId) {
    query.roomId = roomId;
  }
  
  return this.find(query).sort({ start: 1 });
};

// Instance method to check if booking conflicts with another
bookingSchema.methods.conflictsWith = function(otherStart, otherEnd) {
  return (this.start < otherEnd && this.end > otherStart);
};

module.exports = mongoose.model('Booking', bookingSchema);