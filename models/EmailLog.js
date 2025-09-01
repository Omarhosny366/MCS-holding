const mongoose = require('mongoose');

// EmailLog schema according to specifications
const emailLogSchema = new mongoose.Schema({
  bookingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Booking',
    required: true,
    index: true
  },
  to: [{
    type: String,
    required: true,
    lowercase: true,
    trim: true
  }],
  cc: [{
    type: String,
    lowercase: true,
    trim: true
  }],
  subject: {
    type: String,
    required: true,
    trim: true,
    maxlength: [500, 'Subject cannot be more than 500 characters']
  },
  body: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'sent', 'failed', 'bounced'],
    default: 'pending',
    index: true
  },
  sentAt: {
    type: Date,
    default: null
  },
  error: {
    type: String,
    default: null
  },
  messageId: {
    type: String,
    default: null // Email provider's message ID
  },
  hasIcsAttachment: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Indexes for efficient queries
emailLogSchema.index({ bookingId: 1, status: 1 });
emailLogSchema.index({ sentAt: -1 });
emailLogSchema.index({ status: 1, createdAt: -1 });

// Static method to log email sending
emailLogSchema.statics.logEmail = async function(emailData) {
  return await this.create(emailData);
};

// Static method to update email status
emailLogSchema.statics.updateStatus = async function(id, status, additionalData = {}) {
  const updateData = { status, ...additionalData };
  if (status === 'sent') {
    updateData.sentAt = new Date();
  }
  return await this.findByIdAndUpdate(id, updateData, { new: true });
};

// Static method to get email logs for a booking
emailLogSchema.statics.getLogsForBooking = function(bookingId) {
  return this.find({ bookingId }).sort({ createdAt: -1 });
};

module.exports = mongoose.model('EmailLog', emailLogSchema);
