const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  room: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MeetingRoom',
    required: true
  },
  bookedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null // null for anonymous bookings
  },
  bookingDetails: {
    title: {
      type: String,
      required: [true, 'Please provide meeting title'],
      trim: true,
      maxlength: [200, 'Title cannot be more than 200 characters']
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot be more than 1000 characters']
    },
    organizer: {
      name: {
        type: String,
        required: true,
        trim: true
      },
      email: {
        type: String,
        required: true,
        trim: true,
        lowercase: true
      },
      phone: {
        type: String,
        trim: true
      },
      department: {
        type: String,
        trim: true
      }
    },
    attendees: [{
      name: String,
      email: String,
      isExternal: { type: Boolean, default: false },
      status: {
        type: String,
        enum: ['invited', 'accepted', 'declined', 'tentative'],
        default: 'invited'
      }
    }],
    expectedAttendeeCount: {
      type: Number,
      required: true,
      min: [1, 'Must have at least 1 attendee']
    }
  },
  timeSlot: {
    startTime: {
      type: Date,
      required: true
    },
    endTime: {
      type: Date,
      required: true
    },
    duration: {
      type: Number, // in minutes
      required: true
    },
    isRecurring: {
      type: Boolean,
      default: false
    },
    recurrencePattern: {
      frequency: {
        type: String,
        enum: ['daily', 'weekly', 'monthly'],
        default: null
      },
      interval: Number, // every N days/weeks/months
      daysOfWeek: [Number], // 0=Sunday, 1=Monday, etc.
      endDate: Date,
      maxOccurrences: Number
    }
  },
  requirements: {
    setup: {
      type: String,
      enum: ['none', 'presentation', 'video_conference', 'training', 'interview', 'custom'],
      default: 'none'
    },
    equipment: [{
      name: String,
      quantity: { type: Number, default: 1 },
      isRequired: { type: Boolean, default: true }
    }],
    catering: {
      isRequired: { type: Boolean, default: false },
      type: String, // breakfast, lunch, snacks, etc.
      headCount: Number,
      specialRequests: String
    },
    specialRequests: {
      type: String,
      maxlength: [500, 'Special requests cannot be more than 500 characters']
    }
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled', 'completed', 'no_show', 'in_progress'],
    default: 'pending'
  },
  approval: {
    isRequired: {
      type: Boolean,
      default: false
    },
    approvers: [{
      approver: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      approvedAt: {
        type: Date,
        default: null
      },
      decision: {
        type: String,
        enum: ['approved', 'rejected', 'pending'],
        default: 'pending'
      },
      comments: {
        type: String,
        trim: true
      }
    }],
    finalDecision: {
      type: String,
      enum: ['approved', 'rejected', 'pending'],
      default: 'pending'
    },
    finalDecisionAt: {
      type: Date,
      default: null
    },
    rejectionReason: {
      type: String,
      trim: true
    }
  },
  notifications: {
    remindersSent: [{
      type: {
        type: String,
        enum: ['email', 'sms', 'push']
      },
      sentAt: Date,
      recipients: [String]
    }],
    confirmationSent: {
      type: Boolean,
      default: false
    },
    cancellationSent: {
      type: Boolean,
      default: false
    }
  },
  checkIn: {
    actualStartTime: {
      type: Date,
      default: null
    },
    actualEndTime: {
      type: Date,
      default: null
    },
    actualAttendeeCount: {
      type: Number,
      default: null
    },
    noShow: {
      type: Boolean,
      default: false
    },
    checkInCode: {
      type: String,
      default: null
    }
  },
  billing: {
    totalCost: {
      type: Number,
      default: 0
    },
    breakdown: [{
      item: String,
      cost: Number,
      quantity: Number
    }],
    isPaid: {
      type: Boolean,
      default: false
    },
    paidAt: {
      type: Date,
      default: null
    }
  },
  metadata: {
    bookingNumber: {
      type: String,
      unique: true,
      required: true
    },
    source: {
      type: String,
      enum: ['web', 'mobile', 'api', 'admin'],
      default: 'web'
    },
    tags: [{
      type: String,
      trim: true,
      lowercase: true
    }],
    priority: {
      type: String,
      enum: ['low', 'normal', 'high', 'urgent'],
      default: 'normal'
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for duration in hours
bookingSchema.virtual('durationHours').get(function() {
  return this.timeSlot.duration / 60;
});

// Virtual for is past
bookingSchema.virtual('isPast').get(function() {
  return this.timeSlot.endTime < new Date();
});

// Virtual for is upcoming
bookingSchema.virtual('isUpcoming').get(function() {
  const now = new Date();
  return this.timeSlot.startTime > now && this.timeSlot.startTime <= new Date(now.getTime() + 24 * 60 * 60 * 1000);
});

// Virtual for is current
bookingSchema.virtual('isCurrent').get(function() {
  const now = new Date();
  return this.timeSlot.startTime <= now && this.timeSlot.endTime >= now;
});

// Virtual for can be cancelled
bookingSchema.virtual('canBeCancelled').get(function() {
  if (['cancelled', 'completed'].includes(this.status)) return false;
  
  const now = new Date();
  const timeUntilMeeting = this.timeSlot.startTime.getTime() - now.getTime();
  const hoursUntilMeeting = timeUntilMeeting / (1000 * 60 * 60);
  
  return hoursUntilMeeting > 1; // Can cancel if more than 1 hour away
});

// Virtual for approval status
bookingSchema.virtual('approvalStatus').get(function() {
  if (!this.approval.isRequired) return 'not_required';
  return this.approval.finalDecision;
});

// Indexes
bookingSchema.index({ room: 1, 'timeSlot.startTime': 1, 'timeSlot.endTime': 1 });
bookingSchema.index({ status: 1, 'timeSlot.startTime': 1 });
bookingSchema.index({ bookedBy: 1, createdAt: -1 });
bookingSchema.index({ 'bookingDetails.organizer.email': 1 });
bookingSchema.index({ 'metadata.bookingNumber': 1 });
bookingSchema.index({ 'timeSlot.startTime': 1, 'timeSlot.endTime': 1 });

// Text index for search
bookingSchema.index({
  'bookingDetails.title': 'text',
  'bookingDetails.description': 'text',
  'bookingDetails.organizer.name': 'text',
  'metadata.bookingNumber': 'text'
});

// Pre-save middleware to generate booking number
bookingSchema.pre('save', async function(next) {
  if (this.isNew) {
    const year = new Date().getFullYear();
    const month = String(new Date().getMonth() + 1).padStart(2, '0');
    const count = await this.constructor.countDocuments({
      createdAt: {
        $gte: new Date(year, new Date().getMonth(), 1),
        $lt: new Date(year, new Date().getMonth() + 1, 1)
      }
    });
    
    this.metadata.bookingNumber = `MR-${year}${month}-${String(count + 1).padStart(4, '0')}`;
  }
  
  // Calculate duration
  if (this.timeSlot.startTime && this.timeSlot.endTime) {
    const duration = (this.timeSlot.endTime - this.timeSlot.startTime) / (1000 * 60);
    this.timeSlot.duration = duration;
  }
  
  next();
});

// Pre-save validation
bookingSchema.pre('save', function(next) {
  // Validate time slot
  if (this.timeSlot.startTime >= this.timeSlot.endTime) {
    return next(new Error('End time must be after start time'));
  }
  
  // Validate attendee count vs room capacity
  if (this.populated('room') && this.room.capacity < this.bookingDetails.expectedAttendeeCount) {
    return next(new Error('Expected attendee count exceeds room capacity'));
  }
  
  // Validate booking is not in the past
  if (this.isNew && this.timeSlot.startTime < new Date()) {
    return next(new Error('Cannot book a time slot in the past'));
  }
  
  next();
});

// Instance method to check for conflicts
bookingSchema.methods.checkConflicts = async function() {
  const conflicts = await this.constructor.find({
    _id: { $ne: this._id },
    room: this.room,
    status: { $in: ['confirmed', 'pending'] },
    $or: [
      {
        'timeSlot.startTime': {
          $lt: this.timeSlot.endTime,
          $gte: this.timeSlot.startTime
        }
      },
      {
        'timeSlot.endTime': {
          $gt: this.timeSlot.startTime,
          $lte: this.timeSlot.endTime
        }
      },
      {
        'timeSlot.startTime': { $lte: this.timeSlot.startTime },
        'timeSlot.endTime': { $gte: this.timeSlot.endTime }
      }
    ]
  });
  
  return conflicts;
};

// Instance method to update status
bookingSchema.methods.updateStatus = function(newStatus, reason = null) {
  const oldStatus = this.status;
  this.status = newStatus;
  
  // Update timestamps based on status
  if (newStatus === 'confirmed') {
    this.approval.finalDecision = 'approved';
    this.approval.finalDecisionAt = new Date();
  } else if (newStatus === 'cancelled') {
    this.approval.rejectionReason = reason;
  } else if (newStatus === 'in_progress') {
    this.checkIn.actualStartTime = new Date();
  } else if (newStatus === 'completed') {
    if (!this.checkIn.actualStartTime) {
      this.checkIn.actualStartTime = this.timeSlot.startTime;
    }
    this.checkIn.actualEndTime = new Date();
  }
  
  return this.save();
};

// Instance method to check in
bookingSchema.methods.performCheckIn = function(actualAttendeeCount = null) {
  this.checkIn.actualStartTime = new Date();
  if (actualAttendeeCount) {
    this.checkIn.actualAttendeeCount = actualAttendeeCount;
  }
  this.status = 'in_progress';
  return this.save();
};

// Instance method to check out
bookingSchema.methods.performCheckOut = function(actualEndTime = null) {
  this.checkIn.actualEndTime = actualEndTime || new Date();
  this.status = 'completed';
  return this.save();
};

// Static method to get bookings by date range
bookingSchema.statics.getByDateRange = function(startDate, endDate, options = {}) {
  const { roomId = null, status = null, userId = null, limit = 50, skip = 0 } = options;
  
  const query = {
    'timeSlot.startTime': { $gte: startDate, $lte: endDate }
  };
  
  if (roomId) query.room = roomId;
  if (status) query.status = status;
  if (userId) query.bookedBy = userId;
  
  return this.find(query)
    .populate('room', 'name location capacity')
    .populate('bookedBy', 'name profile.department')
    .sort({ 'timeSlot.startTime': 1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get user bookings
bookingSchema.statics.getUserBookings = function(userId, options = {}) {
  const { status = null, upcoming = false, limit = 20, skip = 0 } = options;
  
  const query = {
    $or: [
      { bookedBy: userId },
      { 'bookingDetails.organizer.email': userId } // for anonymous bookings
    ]
  };
  
  if (status) query.status = status;
  if (upcoming) {
    query['timeSlot.startTime'] = { $gt: new Date() };
  }
  
  return this.find(query)
    .populate('room', 'name location')
    .sort({ 'timeSlot.startTime': upcoming ? 1 : -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get room utilization
bookingSchema.statics.getRoomUtilization = function(roomId, startDate, endDate) {
  return this.aggregate([
    {
      $match: {
        room: new mongoose.Types.ObjectId(roomId),
        status: { $in: ['confirmed', 'completed'] },
        'timeSlot.startTime': { $gte: startDate, $lte: endDate }
      }
    },
    {
      $group: {
        _id: null,
        totalBookings: { $sum: 1 },
        totalHours: { $sum: { $divide: ['$timeSlot.duration', 60] } },
        averageDuration: { $avg: '$timeSlot.duration' },
        averageAttendees: { $avg: '$bookingDetails.expectedAttendeeCount' }
      }
    }
  ]);
};

module.exports = mongoose.model('Booking', bookingSchema);