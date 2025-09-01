const mongoose = require('mongoose');

const benefitFeedbackSchema = new mongoose.Schema({
  benefitApplication: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'BenefitApplication',
    required: true
  },
  benefit: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Benefit',
    required: true
  },
  applicant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  feedbackData: {
    // Did they actually apply/subscribe to the benefit?
    actuallyApplied: {
      type: Boolean,
      required: true
    },
    // Rating for the benefit (1-5 stars)
    rating: {
      type: Number,
      min: 1,
      max: 5,
      required: true
    },
    // Additional comments from user
    comments: {
      type: String,
      trim: true,
      maxlength: [1000, 'Comments cannot be more than 1000 characters']
    },
    // User satisfaction with the application process
    processSatisfaction: {
      type: Number,
      min: 1,
      max: 5,
      default: null
    },
    // Would they recommend this benefit to others?
    wouldRecommend: {
      type: Boolean,
      default: null
    },
    // Difficulty level of application process
    applicationDifficulty: {
      type: String,
      enum: ['very_easy', 'easy', 'moderate', 'difficult', 'very_difficult'],
      default: null
    }
  },
  responseMetadata: {
    // How did they respond? (email link, manual reminder, etc.)
    responseMethod: {
      type: String,
      enum: ['email_link', 'manual_reminder', 'admin_followup', 'other'],
      default: 'email_link'
    },
    // When they responded
    respondedAt: {
      type: Date,
      default: Date.now
    },
    // IP address for tracking (optional)
    ipAddress: {
      type: String,
      default: null
    },
    // User agent for tracking (optional)
    userAgent: {
      type: String,
      default: null
    },
    // Token used to access feedback form (for security)
    responseToken: {
      type: String,
      unique: true,
      required: true
    },
    // Token expiry date
    tokenExpiresAt: {
      type: Date,
      required: true
    },
    // Whether token has been used
    tokenUsed: {
      type: Boolean,
      default: false
    }
  },
  adminNotes: [{
    note: {
      type: String,
      trim: true,
      maxlength: [500, 'Admin note cannot be more than 500 characters']
    },
    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    addedAt: {
      type: Date,
      default: Date.now
    }
  }],
  status: {
    type: String,
    enum: ['pending', 'completed', 'expired', 'cancelled'],
    default: 'pending'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for days since reminder sent
benefitFeedbackSchema.virtual('daysSinceReminder').get(function() {
  const now = new Date();
  const created = this.createdAt;
  return Math.floor((now - created) / (1000 * 60 * 60 * 24));
});

// Virtual for is token expired
benefitFeedbackSchema.virtual('isTokenExpired').get(function() {
  return this.responseMetadata.tokenExpiresAt < new Date();
});

// Virtual for response time in hours
benefitFeedbackSchema.virtual('responseTimeHours').get(function() {
  if (this.status !== 'completed') return null;
  const created = this.createdAt;
  const responded = this.responseMetadata.respondedAt;
  return Math.floor((responded - created) / (1000 * 60 * 60));
});

// Indexes
benefitFeedbackSchema.index({ benefitApplication: 1 });
benefitFeedbackSchema.index({ benefit: 1, createdAt: -1 });
benefitFeedbackSchema.index({ applicant: 1, createdAt: -1 });
benefitFeedbackSchema.index({ 'responseMetadata.responseToken': 1 });
benefitFeedbackSchema.index({ status: 1, createdAt: -1 });
benefitFeedbackSchema.index({ 'responseMetadata.tokenExpiresAt': 1 });

// Text index for search
benefitFeedbackSchema.index({
  'feedbackData.comments': 'text',
  'adminNotes.note': 'text'
});

// Pre-save middleware to handle token expiry
benefitFeedbackSchema.pre('save', function(next) {
  // Set token expiry to 30 days from creation if not set
  if (this.isNew && !this.responseMetadata.tokenExpiresAt) {
    this.responseMetadata.tokenExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  }
  
  // Mark as expired if token expired and not completed
  if (this.isTokenExpired && this.status === 'pending') {
    this.status = 'expired';
  }
  
  next();
});

// Instance method to generate secure token
benefitFeedbackSchema.methods.generateResponseToken = function() {
  try {
    const crypto = require('crypto');
    const token = crypto.randomBytes(32).toString('hex');
    this.responseMetadata.responseToken = token;
    return token;
  } catch (error) {
    console.error('Error generating token:', error);
    // Fallback token generation
    const fallbackToken = Math.random().toString(36).substring(2) + Date.now().toString(36);
    this.responseMetadata.responseToken = fallbackToken;
    return fallbackToken;
  }
};

// Instance method to verify token
benefitFeedbackSchema.methods.verifyToken = function(token) {
  return !this.isTokenExpired && 
         !this.responseMetadata.tokenUsed && 
         this.responseMetadata.responseToken === token;
};

// Instance method to mark token as used
benefitFeedbackSchema.methods.useToken = function() {
  this.responseMetadata.tokenUsed = true;
  this.status = 'completed';
  return this.save();
};

// Instance method to add admin note
benefitFeedbackSchema.methods.addAdminNote = function(note, adminId) {
  this.adminNotes.push({
    note,
    addedBy: adminId,
    addedAt: new Date()
  });
  return this.save();
};

// Static method to get feedback by benefit
benefitFeedbackSchema.statics.getFeedbackByBenefit = function(benefitId, options = {}) {
  const { limit = 20, skip = 0, status = null } = options;
  
  const query = { benefit: benefitId };
  if (status) query.status = status;
  
  return this.find(query)
    .populate('benefitApplication', 'metadata.applicationNumber status')
    .populate('applicant', 'name profile.department')
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get feedback statistics
benefitFeedbackSchema.statics.getFeedbackStatistics = function(filters = {}) {
  const { benefitId = null, startDate = null, endDate = null } = filters;
  
  const matchQuery = {};
  if (benefitId) matchQuery.benefit = new mongoose.Types.ObjectId(benefitId);
  if (startDate && endDate) {
    matchQuery.createdAt = { $gte: startDate, $lte: endDate };
  }
  
  return this.aggregate([
    { $match: matchQuery },
    {
      $group: {
        _id: '$benefit',
        totalResponses: { $sum: 1 },
        completedResponses: {
          $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
        },
        actuallyApplied: {
          $sum: { $cond: ['$feedbackData.actuallyApplied', 1, 0] }
        },
        averageRating: { $avg: '$feedbackData.rating' },
        averageProcessSatisfaction: { $avg: '$feedbackData.processSatisfaction' },
        wouldRecommend: {
          $sum: { $cond: ['$feedbackData.wouldRecommend', 1, 0] }
        },
        responseRate: {
          $multiply: [
            { $divide: [
              { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
              { $sum: 1 }
            ]},
            100
          ]
        },
        averageResponseTime: {
          $avg: {
            $cond: {
              if: { $eq: ['$status', 'completed'] },
              then: {
                $divide: [
                  { $subtract: ['$responseMetadata.respondedAt', '$createdAt'] },
                  3600000 // Convert to hours
                ]
              },
              else: null
            }
          }
        }
      }
    },
    {
      $lookup: {
        from: 'benefits',
        localField: '_id',
        foreignField: '_id',
        as: 'benefitInfo'
      }
    },
    {
      $unwind: '$benefitInfo'
    },
    {
      $project: {
        benefitTitle: '$benefitInfo.title',
        benefitCategory: '$benefitInfo.category',
        totalResponses: 1,
        completedResponses: 1,
        actuallyApplied: 1,
        averageRating: { $round: ['$averageRating', 2] },
        averageProcessSatisfaction: { $round: ['$averageProcessSatisfaction', 2] },
        wouldRecommend: 1,
        responseRate: { $round: ['$responseRate', 2] },
        averageResponseTime: { $round: ['$averageResponseTime', 2] },
        applicationRate: {
          $round: [
            { $multiply: [
              { $divide: ['$actuallyApplied', '$completedResponses'] },
              100
            ]},
            2
          ]
        }
      }
    }
  ]);
};

// Static method to clean up expired feedback requests
benefitFeedbackSchema.statics.cleanupExpired = function() {
  return this.updateMany(
    {
      'responseMetadata.tokenExpiresAt': { $lte: new Date() },
      status: 'pending'
    },
    {
      $set: { status: 'expired' }
    }
  );
};

module.exports = mongoose.model('BenefitFeedback', benefitFeedbackSchema);
