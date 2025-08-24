const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: function() {
      return this.type !== 'broadcast';
    }
  },
  
  type: {
    type: String,
    enum: ['booking', 'announcement', 'benefit', 'quote', 'system', 'photo', 'broadcast'],
    required: true
  },
  
  title: {
    type: String,
    required: true,
    maxlength: 200
  },
  
  message: {
    type: String,
    required: true,
    maxlength: 1000
  },
  
  // Related entity information
  relatedEntity: {
    entityType: {
      type: String,
      enum: ['booking', 'announcement', 'benefit', 'quote', 'photo', 'user'],
      default: null
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    }
  },
  
  // Notification metadata
  metadata: {
    icon: {
      type: String,
      default: 'fas fa-bell'
    },
    color: {
      type: String,
      enum: ['primary', 'success', 'info', 'warning', 'danger', 'accent', 'secondary'],
      default: 'primary'
    },
    priority: {
      type: String,
      enum: ['low', 'normal', 'high', 'urgent'],
      default: 'normal'
    },
    category: {
      type: String,
      default: 'general'
    }
  },
  
  // Status and delivery
  status: {
    type: String,
    enum: ['pending', 'sent', 'delivered', 'read', 'failed'],
    default: 'pending'
  },
  
  isRead: {
    type: Boolean,
    default: false
  },
  
  readAt: {
    type: Date,
    default: null
  },
  
  // Email notification
  emailNotification: {
    enabled: {
      type: Boolean,
      default: false
    },
    sent: {
      type: Boolean,
      default: false
    },
    sentAt: {
      type: Date,
      default: null
    },
    emailTemplate: {
      type: String,
      default: 'default'
    }
  },
  
  // Push notification
  pushNotification: {
    enabled: {
      type: Boolean,
      default: true
    },
    sent: {
      type: Boolean,
      default: false
    },
    sentAt: {
      type: Date,
      default: null
    }
  },
  
  // Expiration
  expiresAt: {
    type: Date,
    default: null
  },
  
  // Creator
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

// Indexes
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ type: 1, createdAt: -1 });
notificationSchema.index({ status: 1 });
notificationSchema.index({ isRead: 1, recipient: 1 });
notificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Instance methods
notificationSchema.methods.markAsRead = function() {
  this.isRead = true;
  this.readAt = new Date();
  this.status = 'read';
  return this.save();
};

notificationSchema.methods.markEmailAsSent = function() {
  this.emailNotification.sent = true;
  this.emailNotification.sentAt = new Date();
  return this.save();
};

notificationSchema.methods.markPushAsSent = function() {
  this.pushNotification.sent = true;
  this.pushNotification.sentAt = new Date();
  this.status = 'sent';
  return this.save();
};

// Static methods
notificationSchema.statics.createBookingNotification = async function(bookingData, recipientId, createdById) {
  return this.create({
    recipient: recipientId,
    type: 'booking',
    title: 'Meeting Room Booking',
    message: `Your meeting "${bookingData.title}" has been booked for ${new Date(bookingData.startTime).toLocaleString()}`,
    relatedEntity: {
      entityType: 'booking',
      entityId: bookingData._id
    },
    metadata: {
      icon: 'fas fa-calendar-plus',
      color: 'success',
      priority: 'normal'
    },
    emailNotification: { enabled: true },
    createdBy: createdById
  });
};

notificationSchema.statics.createAnnouncementNotification = async function(announcementData, recipientId, createdById) {
  return this.create({
    recipient: recipientId,
    type: 'announcement',
    title: 'New Announcement',
    message: `New announcement: ${announcementData.title}`,
    relatedEntity: {
      entityType: 'announcement',
      entityId: announcementData._id
    },
    metadata: {
      icon: 'fas fa-bullhorn',
      color: 'primary',
      priority: announcementData.priority || 'normal'
    },
    emailNotification: { enabled: true },
    pushNotification: { enabled: true },
    createdBy: createdById
  });
};

notificationSchema.statics.createBroadcastNotification = async function(data, createdById) {
  return this.create({
    type: 'broadcast',
    title: data.title,
    message: data.message,
    metadata: {
      icon: data.icon || 'fas fa-bullhorn',
      color: data.color || 'primary',
      priority: data.priority || 'normal'
    },
    emailNotification: { enabled: data.sendEmail || false },
    pushNotification: { enabled: true },
    createdBy: createdById
  });
};

// Virtuals
notificationSchema.virtual('isExpired').get(function() {
  return this.expiresAt && this.expiresAt < new Date();
});

notificationSchema.virtual('timeAgo').get(function() {
  const now = new Date();
  const diff = now - this.createdAt;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} minute${minutes !== 1 ? 's' : ''} ago`;
  if (hours < 24) return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
  if (days < 7) return `${days} day${days !== 1 ? 's' : ''} ago`;
  return this.createdAt.toLocaleDateString();
});

notificationSchema.set('toJSON', { virtuals: true });
notificationSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Notification', notificationSchema);
