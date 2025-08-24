const mongoose = require('mongoose');

const announcementSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Please provide a title'],
    trim: true,
    maxlength: [200, 'Title cannot be more than 200 characters']
  },
  content: {
    type: String,
    required: [true, 'Please provide content'],
    trim: true,
    maxlength: [5000, 'Content cannot be more than 5000 characters']
  },
  summary: {
    type: String,
    trim: true,
    maxlength: [300, 'Summary cannot be more than 300 characters']
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  category: {
    type: String,
    enum: ['general', 'urgent', 'event', 'policy', 'celebration', 'maintenance'],
    default: 'general'
  },
  priority: {
    type: String,
    enum: ['low', 'normal', 'high', 'critical'],
    default: 'normal'
  },
  status: {
    type: String,
    enum: ['draft', 'published', 'archived'],
    default: 'draft'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isPinned: {
    type: Boolean,
    default: false
  },
  publishDate: {
    type: Date,
    default: null
  },
  expiryDate: {
    type: Date,
    default: null
  },
  targetAudience: {
    departments: [{
      type: String,
      trim: true
    }],
    roles: [{
      type: String,
      enum: ['user', 'admin', 'all'],
      default: 'all'
    }],
    allUsers: {
      type: Boolean,
      default: true
    }
  },
  attachments: [{
    fileName: String,
    originalName: String,
    filePath: String,
    fileSize: Number,
    mimeType: String,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  tags: [{
    type: String,
    trim: true,
    lowercase: true
  }],
  readBy: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    readAt: {
      type: Date,
      default: Date.now
    },
    acknowledgedAt: {
      type: Date,
      default: null
    }
  }],
  reactions: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    type: {
      type: String,
      enum: ['like', 'love', 'helpful', 'important'],
      required: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  comments: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    content: {
      type: String,
      required: true,
      maxlength: [1000, 'Comment cannot be more than 1000 characters']
    },
    isApproved: {
      type: Boolean,
      default: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    updatedAt: {
      type: Date,
      default: Date.now
    }
  }],
  notifications: {
    pushSent: {
      type: Boolean,
      default: false
    },
    emailSent: {
      type: Boolean,
      default: false
    },
    sentAt: {
      type: Date,
      default: null
    },
    recipientCount: {
      type: Number,
      default: 0
    }
  },
  analytics: {
    views: {
      type: Number,
      default: 0
    },
    uniqueViews: {
      type: Number,
      default: 0
    },
    clickThroughs: {
      type: Number,
      default: 0
    },
    lastViewedAt: {
      type: Date,
      default: null
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for read status
announcementSchema.virtual('isRead').get(function() {
  return this.readBy && this.readBy.length > 0;
});

// Virtual for reaction counts
announcementSchema.virtual('reactionCounts').get(function() {
  const counts = { like: 0, love: 0, helpful: 0, important: 0, total: 0 };
  
  if (this.reactions) {
    this.reactions.forEach(reaction => {
      counts[reaction.type] = (counts[reaction.type] || 0) + 1;
      counts.total += 1;
    });
  }
  
  return counts;
});

// Virtual for comment count
announcementSchema.virtual('commentCount').get(function() {
  return this.comments ? this.comments.filter(c => c.isApproved).length : 0;
});

// Virtual for read percentage
announcementSchema.virtual('readPercentage').get(function() {
  if (!this.notifications.recipientCount || this.notifications.recipientCount === 0) return 0;
  return Math.round((this.readBy.length / this.notifications.recipientCount) * 100);
});

// Virtual for is expired
announcementSchema.virtual('isExpired').get(function() {
  return this.expiryDate && this.expiryDate < new Date();
});

// Virtual for is published
announcementSchema.virtual('isPublished').get(function() {
  return this.status === 'published' && 
         this.isActive && 
         (!this.publishDate || this.publishDate <= new Date()) &&
         (!this.expiryDate || this.expiryDate > new Date());
});

// Indexes for better performance
announcementSchema.index({ status: 1, isActive: 1, publishDate: -1 });
announcementSchema.index({ author: 1, createdAt: -1 });
announcementSchema.index({ category: 1, priority: -1 });
announcementSchema.index({ isPinned: -1, createdAt: -1 });
announcementSchema.index({ tags: 1 });
announcementSchema.index({ 'targetAudience.departments': 1 });
announcementSchema.index({ expiryDate: 1 });

// Pre-save middleware
announcementSchema.pre('save', function(next) {
  // Auto-generate summary if not provided
  if (!this.summary && this.content) {
    this.summary = this.content.substring(0, 297) + '...';
  }
  
  // Set publish date if status changed to published
  if (this.isModified('status') && this.status === 'published' && !this.publishDate) {
    this.publishDate = new Date();
  }
  
  next();
});

// Instance method to add reaction
announcementSchema.methods.addReaction = function(userId, reactionType) {
  // Remove existing reaction from this user first
  this.reactions = this.reactions.filter(r => !r.user.equals(userId));
  
  // Add new reaction
  this.reactions.push({
    user: userId,
    type: reactionType
  });
  
  return this.save();
};

// Instance method to remove reaction
announcementSchema.methods.removeReaction = function(userId) {
  this.reactions = this.reactions.filter(r => !r.user.equals(userId));
  return this.save();
};

// Instance method to mark as read
announcementSchema.methods.markAsRead = function(userId, acknowledged = false) {
  const existingRead = this.readBy.find(r => r.user.equals(userId));
  
  if (!existingRead) {
    this.readBy.push({
      user: userId,
      readAt: new Date(),
      acknowledgedAt: acknowledged ? new Date() : null
    });
    
    // Update analytics
    this.analytics.views += 1;
    this.analytics.lastViewedAt = new Date();
    
    // Check if this is a unique view
    if (!this.readBy.some(r => r.user.equals(userId) && r !== this.readBy[this.readBy.length - 1])) {
      this.analytics.uniqueViews += 1;
    }
  } else if (acknowledged && !existingRead.acknowledgedAt) {
    existingRead.acknowledgedAt = new Date();
  }
  
  return this.save();
};

// Instance method to add comment
announcementSchema.methods.addComment = function(userId, content) {
  this.comments.push({
    user: userId,
    content: content.trim(),
    createdAt: new Date(),
    updatedAt: new Date()
  });
  
  return this.save();
};

// Static method to get published announcements
announcementSchema.statics.getPublished = function(options = {}) {
  const {
    department = null,
    role = null,
    limit = 20,
    skip = 0,
    category = null,
    priority = null
  } = options;
  
  const query = {
    status: 'published',
    isActive: true,
    $or: [
      { publishDate: { $lte: new Date() } },
      { publishDate: null }
    ],
    $or: [
      { expiryDate: { $gt: new Date() } },
      { expiryDate: null }
    ]
  };
  
  // Filter by target audience
  if (department || role) {
    const audienceQuery = { $or: [{ 'targetAudience.allUsers': true }] };
    
    if (department) {
      audienceQuery.$or.push({ 'targetAudience.departments': department });
    }
    
    if (role) {
      audienceQuery.$or.push({ 'targetAudience.roles': role });
    }
    
    query.$and = [query, audienceQuery];
  }
  
  if (category) {
    query.category = category;
  }
  
  if (priority) {
    query.priority = priority;
  }
  
  return this.find(query)
    .populate('author', 'name profile.department profile.position')
    .sort({ isPinned: -1, priority: -1, publishDate: -1, createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get announcement with read status for user
announcementSchema.statics.getWithReadStatus = function(announcementId, userId) {
  return this.findById(announcementId)
    .populate('author', 'name profile.department profile.position')
    .populate('comments.user', 'name profile.avatar')
    .populate('reactions.user', 'name')
    .then(announcement => {
      if (announcement) {
        const readStatus = announcement.readBy.find(r => r.user.equals(userId));
        return {
          ...announcement.toObject(),
          userReadStatus: readStatus || null,
          userReaction: announcement.reactions.find(r => r.user.equals(userId)) || null
        };
      }
      return null;
    });
};

// Static method to clean up expired announcements
announcementSchema.statics.cleanupExpired = function() {
  return this.updateMany(
    {
      expiryDate: { $lte: new Date() },
      status: 'published'
    },
    {
      $set: { status: 'archived', isActive: false }
    }
  );
};

module.exports = mongoose.model('Announcement', announcementSchema);