const mongoose = require('mongoose');

const benefitApplicationSchema = new mongoose.Schema({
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
  applicationData: {
    personalInfo: {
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
        required: true,
        trim: true
      },
      employeeId: {
        type: String,
        trim: true
      },
      department: {
        type: String,
        required: true,
        trim: true
      },
      position: {
        type: String,
        required: true,
        trim: true
      },
      startDate: {
        type: Date,
        required: true
      }
    },
    applicationDetails: {
      reason: {
        type: String,
        required: true,
        trim: true,
        maxlength: [1000, 'Reason cannot be more than 1000 characters']
      },
      requestedAmount: {
        type: Number,
        default: null
      },
      preferredStartDate: {
        type: Date,
        default: null
      },
      additionalInfo: {
        type: String,
        trim: true,
        maxlength: [2000, 'Additional information cannot be more than 2000 characters']
      }
    },
    customFields: [{
      fieldName: String,
      fieldValue: String,
      fieldType: {
        type: String,
        enum: ['text', 'number', 'date', 'boolean', 'select']
      }
    }]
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
  status: {
    type: String,
    enum: ['pending', 'under_review', 'approved', 'rejected', 'cancelled', 'expired'],
    default: 'pending'
  },
  priority: {
    type: String,
    enum: ['low', 'normal', 'high', 'urgent'],
    default: 'normal'
  },
  reviewProcess: {
    reviewers: [{
      reviewer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      reviewedAt: {
        type: Date,
        default: null
      },
      decision: {
        type: String,
        enum: ['approve', 'reject', 'request_changes'],
        default: null
      },
      comments: {
        type: String,
        trim: true,
        maxlength: [1000, 'Review comments cannot be more than 1000 characters']
      },
      stage: {
        type: String,
        default: 'initial_review'
      }
    }],
    currentStage: {
      type: String,
      default: 'initial_review'
    },
    finalDecision: {
      type: String,
      enum: ['approved', 'rejected'],
      default: null
    },
    finalDecisionDate: {
      type: Date,
      default: null
    },
    finalDecisionBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    decisionReason: {
      type: String,
      trim: true,
      maxlength: [1000, 'Decision reason cannot be more than 1000 characters']
    }
  },
  timeline: [{
    action: {
      type: String,
      required: true
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    timestamp: {
      type: Date,
      default: Date.now
    },
    details: {
      type: String,
      trim: true
    },
    oldStatus: String,
    newStatus: String
  }],
  notifications: {
    applicantNotified: {
      type: Boolean,
      default: false
    },
    reviewersNotified: {
      type: Boolean,
      default: false
    },
    lastNotificationSent: {
      type: Date,
      default: null
    }
  },
  reminderTracking: {
    reminderScheduled: {
      type: Boolean,
      default: false
    },
    reminderSentAt: {
      type: Date,
      default: null
    },
    reminderJobId: {
      type: String,
      default: null
    },
    manualReminders: [{
      sentBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      sentAt: {
        type: Date,
        default: Date.now
      },
      reason: {
        type: String,
        trim: true
      }
    }]
  },
  metadata: {
    applicationNumber: {
      type: String,
      unique: true,
      required: true
    },
    submissionDate: {
      type: Date,
      default: Date.now
    },
    lastModified: {
      type: Date,
      default: Date.now
    },
    expiryDate: {
      type: Date,
      default: null
    },
    tags: [{
      type: String,
      trim: true,
      lowercase: true
    }]
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for days since application
benefitApplicationSchema.virtual('daysSinceApplication').get(function() {
  const now = new Date();
  const submitted = this.metadata.submissionDate;
  const diffTime = now - submitted;
  return Math.floor(diffTime / (1000 * 60 * 60 * 24));
});

// Virtual for is expired
benefitApplicationSchema.virtual('isExpired').get(function() {
  return this.metadata.expiryDate && this.metadata.expiryDate < new Date();
});

// Virtual for current reviewer
benefitApplicationSchema.virtual('currentReviewer').get(function() {
  const activeReviews = this.reviewProcess.reviewers.filter(r => !r.reviewedAt);
  return activeReviews.length > 0 ? activeReviews[0] : null;
});

// Virtual for application age in days
benefitApplicationSchema.virtual('applicationAge').get(function() {
  const now = new Date();
  const created = this.createdAt;
  return Math.floor((now - created) / (1000 * 60 * 60 * 24));
});

// Indexes
benefitApplicationSchema.index({ benefit: 1, applicant: 1 });
benefitApplicationSchema.index({ status: 1, createdAt: -1 });
benefitApplicationSchema.index({ applicant: 1, createdAt: -1 });
benefitApplicationSchema.index({ 'reviewProcess.reviewers.reviewer': 1 });
// Note: metadata.applicationNumber already has unique:true which creates an index
benefitApplicationSchema.index({ 'metadata.submissionDate': -1 });

// Text index for search
benefitApplicationSchema.index({ 
  'applicationData.personalInfo.name': 'text',
  'applicationData.personalInfo.email': 'text',
  'applicationData.applicationDetails.reason': 'text',
  'metadata.applicationNumber': 'text'
});

// Pre-save middleware to generate application number
benefitApplicationSchema.pre('save', async function(next) {
  if (this.isNew) {
    const year = new Date().getFullYear();
    const month = String(new Date().getMonth() + 1).padStart(2, '0');
    const count = await this.constructor.countDocuments({
      createdAt: {
        $gte: new Date(year, new Date().getMonth(), 1),
        $lt: new Date(year, new Date().getMonth() + 1, 1)
      }
    });
    
    this.metadata.applicationNumber = `BA-${year}${month}-${String(count + 1).padStart(4, '0')}`;
    
    // Add initial timeline entry
    this.timeline.push({
      action: 'Application Submitted',
      performedBy: this.applicant,
      timestamp: new Date(),
      details: 'Initial application submitted',
      newStatus: 'pending'
    });
  }
  
  // Update lastModified
  this.metadata.lastModified = new Date();
  next();
});

// Instance method to add timeline entry
benefitApplicationSchema.methods.addTimelineEntry = function(action, performedBy, details, statusChange = null) {
  const entry = {
    action,
    performedBy,
    timestamp: new Date(),
    details
  };
  
  if (statusChange) {
    entry.oldStatus = this.status;
    entry.newStatus = statusChange.newStatus;
    this.status = statusChange.newStatus;
  }
  
  this.timeline.push(entry);
  return this.save();
};

// Instance method to update status
benefitApplicationSchema.methods.updateStatus = function(newStatus, performedBy, reason = null) {
  const oldStatus = this.status;
  this.status = newStatus;
  
  this.timeline.push({
    action: `Status changed to ${newStatus}`,
    performedBy,
    timestamp: new Date(),
    details: reason || `Status updated from ${oldStatus} to ${newStatus}`,
    oldStatus,
    newStatus
  });
  
  return this.save();
};

// Instance method to add review
benefitApplicationSchema.methods.addReview = function(reviewerId, decision, comments, stage = 'initial_review') {
  const existingReview = this.reviewProcess.reviewers.find(r => 
    r.reviewer.equals(reviewerId) && r.stage === stage
  );
  
  if (existingReview) {
    existingReview.reviewedAt = new Date();
    existingReview.decision = decision;
    existingReview.comments = comments;
  } else {
    this.reviewProcess.reviewers.push({
      reviewer: reviewerId,
      reviewedAt: new Date(),
      decision,
      comments,
      stage
    });
  }
  
  // Update status based on decision
  let newStatus = this.status;
  if (decision === 'approve') {
    newStatus = 'approved';
    this.reviewProcess.finalDecision = 'approved';
    this.reviewProcess.finalDecisionDate = new Date();
    this.reviewProcess.finalDecisionBy = reviewerId;
  } else if (decision === 'reject') {
    newStatus = 'rejected';
    this.reviewProcess.finalDecision = 'rejected';
    this.reviewProcess.finalDecisionDate = new Date();
    this.reviewProcess.finalDecisionBy = reviewerId;
  } else if (decision === 'request_changes') {
    newStatus = 'under_review';
  }
  
  if (newStatus !== this.status) {
    return this.updateStatus(newStatus, reviewerId, `Application ${decision}d: ${comments}`);
  }
  
  return this.save();
};

// Static method to get applications by status
benefitApplicationSchema.statics.getByStatus = function(status, options = {}) {
  const { limit = 20, skip = 0, benefitId = null, reviewerId = null } = options;
  
  const query = { status };
  if (benefitId) query.benefit = benefitId;
  if (reviewerId) query['reviewProcess.reviewers.reviewer'] = reviewerId;
  
  return this.find(query)
    .populate('benefit', 'title category')
    .populate('applicant', 'name profile.department profile.position')
    .populate('reviewProcess.reviewers.reviewer', 'name profile.department')
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get user applications
benefitApplicationSchema.statics.getUserApplications = function(userId, options = {}) {
  const { limit = 20, skip = 0, status = null } = options;
  
  const query = { applicant: userId };
  if (status) query.status = status;
  
  return this.find(query)
    .populate('benefit', 'title category icon')
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get pending applications for reviewer
benefitApplicationSchema.statics.getPendingForReviewer = function(reviewerId, options = {}) {
  const { limit = 20, skip = 0 } = options;
  
  return this.find({
    status: { $in: ['pending', 'under_review'] },
    'reviewProcess.reviewers.reviewer': reviewerId,
    'reviewProcess.reviewers.reviewedAt': null
  })
    .populate('benefit', 'title category')
    .populate('applicant', 'name profile.department profile.position')
    .sort({ priority: -1, createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get application statistics
benefitApplicationSchema.statics.getStatistics = function(filters = {}) {
  const { startDate = null, endDate = null, benefitId = null } = filters;
  
  const matchQuery = {};
  if (startDate && endDate) {
    matchQuery.createdAt = { $gte: startDate, $lte: endDate };
  }
  if (benefitId) {
    matchQuery.benefit = new mongoose.Types.ObjectId(benefitId);
  }
  
  return this.aggregate([
    { $match: matchQuery },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        avgProcessingTime: {
          $avg: {
            $cond: {
              if: { $in: ['$status', ['approved', 'rejected']] },
              then: {
                $divide: [
                  { $subtract: ['$reviewProcess.finalDecisionDate', '$createdAt'] },
                  86400000 // Convert to days
                ]
              },
              else: null
            }
          }
        }
      }
    },
    {
      $group: {
        _id: null,
        totalApplications: { $sum: '$count' },
        statusBreakdown: {
          $push: {
            status: '$_id',
            count: '$count',
            avgProcessingTime: '$avgProcessingTime'
          }
        }
      }
    }
  ]);
};

module.exports = mongoose.model('BenefitApplication', benefitApplicationSchema);
