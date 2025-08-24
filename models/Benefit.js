const mongoose = require('mongoose');

const benefitSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Please provide a benefit title'],
    trim: true,
    maxlength: [200, 'Title cannot be more than 200 characters']
  },
  description: {
    type: String,
    required: [true, 'Please provide a description'],
    trim: true,
    maxlength: [2000, 'Description cannot be more than 2000 characters']
  },
  category: {
    type: String,
    enum: ['health', 'education', 'workplace', 'financial', 'wellness', 'family', 'other'],
    required: true
  },
  requirements: [{
    type: String,
    trim: true,
    maxlength: [300, 'Requirement cannot be more than 300 characters']
  }],
  benefitDetails: [{
    type: String,
    trim: true,
    maxlength: [300, 'Benefit detail cannot be more than 300 characters']
  }],
  eligibilityCriteria: {
    minEmploymentDuration: {
      type: Number, // in days
      default: 0
    },
    employmentType: [{
      type: String,
      enum: ['full-time', 'part-time', 'contract', 'intern']
    }],
    departments: [{
      type: String,
      trim: true
    }],
    minimumGrade: {
      type: String,
      default: null
    }
  },
  applicationProcess: {
    deadline: {
      type: Date,
      default: null
    },
    isApplicationRequired: {
      type: Boolean,
      default: true
    },
    requiredDocuments: [{
      type: String,
      trim: true
    }],
    approvalRequired: {
      type: Boolean,
      default: true
    },
    approvers: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }]
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'suspended', 'expired'],
    default: 'active'
  },
  isVisible: {
    type: Boolean,
    default: true
  },
  priority: {
    type: Number,
    default: 1,
    min: 1,
    max: 10
  },
  icon: {
    type: String,
    default: 'fas fa-gift'
  },
  metadata: {
    maxApplicationsPerYear: {
      type: Number,
      default: null
    },
    budgetLimit: {
      type: Number,
      default: null
    },
    currency: {
      type: String,
      default: 'USD'
    },
    effectiveDate: {
      type: Date,
      default: Date.now
    },
    expiryDate: {
      type: Date,
      default: null
    }
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  analytics: {
    totalApplications: {
      type: Number,
      default: 0
    },
    approvedApplications: {
      type: Number,
      default: 0
    },
    views: {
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

// Virtual for approval rate
benefitSchema.virtual('approvalRate').get(function() {
  if (this.analytics.totalApplications === 0) return 0;
  return Math.round((this.analytics.approvedApplications / this.analytics.totalApplications) * 100);
});

// Virtual for is expired
benefitSchema.virtual('isExpired').get(function() {
  return this.metadata.expiryDate && this.metadata.expiryDate < new Date();
});

// Virtual for is deadline passed
benefitSchema.virtual('isDeadlinePassed').get(function() {
  return this.applicationProcess.deadline && this.applicationProcess.deadline < new Date();
});

// Virtual for days until deadline
benefitSchema.virtual('daysUntilDeadline').get(function() {
  if (!this.applicationProcess.deadline) return null;
  const now = new Date();
  const deadline = this.applicationProcess.deadline;
  const diffTime = deadline - now;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Indexes
benefitSchema.index({ status: 1, isVisible: 1, priority: -1 });
benefitSchema.index({ category: 1, status: 1 });
benefitSchema.index({ createdBy: 1 });
benefitSchema.index({ 'applicationProcess.deadline': 1 });
benefitSchema.index({ 'metadata.effectiveDate': 1, 'metadata.expiryDate': 1 });

// Text index for search
benefitSchema.index({ title: 'text', description: 'text', category: 'text' });

// Instance method to check eligibility
benefitSchema.methods.checkEligibility = function(user) {
  const criteria = this.eligibilityCriteria;
  
  // Check employment duration
  if (criteria.minEmploymentDuration) {
    const employmentDays = Math.floor((new Date() - user.createdAt) / (1000 * 60 * 60 * 24));
    if (employmentDays < criteria.minEmploymentDuration) {
      return { eligible: false, reason: 'Minimum employment duration not met' };
    }
  }
  
  // Check employment type
  if (criteria.employmentType.length > 0 && user.profile.employmentType) {
    if (!criteria.employmentType.includes(user.profile.employmentType)) {
      return { eligible: false, reason: 'Employment type not eligible' };
    }
  }
  
  // Check department
  if (criteria.departments.length > 0 && user.profile.department) {
    if (!criteria.departments.includes(user.profile.department)) {
      return { eligible: false, reason: 'Department not eligible' };
    }
  }
  
  // Check if deadline passed
  if (this.isDeadlinePassed) {
    return { eligible: false, reason: 'Application deadline has passed' };
  }
  
  // Check if benefit is expired
  if (this.isExpired) {
    return { eligible: false, reason: 'Benefit has expired' };
  }
  
  return { eligible: true, reason: null };
};

// Instance method to increment views
benefitSchema.methods.incrementView = function() {
  this.analytics.views += 1;
  this.analytics.lastViewedAt = new Date();
  return this.save();
};

// Static method to get active benefits
benefitSchema.statics.getActive = function(options = {}) {
  const {
    category = null,
    department = null,
    employmentType = null,
    limit = 20,
    skip = 0
  } = options;
  
  const query = {
    status: 'active',
    isVisible: true,
    $or: [
      { 'metadata.expiryDate': { $gt: new Date() } },
      { 'metadata.expiryDate': null }
    ]
  };
  
  if (category) query.category = category;
  if (department) {
    query.$or = [
      { 'eligibilityCriteria.departments': { $size: 0 } },
      { 'eligibilityCriteria.departments': department }
    ];
  }
  if (employmentType) {
    query.$or = [
      { 'eligibilityCriteria.employmentType': { $size: 0 } },
      { 'eligibilityCriteria.employmentType': employmentType }
    ];
  }
  
  return this.find(query)
    .populate('createdBy', 'name profile.department')
    .sort({ priority: -1, createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to clean up expired benefits
benefitSchema.statics.cleanupExpired = function() {
  return this.updateMany(
    {
      'metadata.expiryDate': { $lte: new Date() },
      status: 'active'
    },
    {
      $set: { status: 'expired' }
    }
  );
};

module.exports = mongoose.model('Benefit', benefitSchema);