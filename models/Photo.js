const mongoose = require('mongoose');

const photoSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: [100, 'Title cannot be more than 100 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot be more than 500 characters']
  },
  filename: {
    type: String,
    required: true,
    trim: true
  },
  originalName: {
    type: String,
    required: true,
    trim: true
  },
  // File path for the main image
  imagePath: {
    type: String,
    required: true,
    trim: true
  },
  // File path for the thumbnail
  thumbnailPath: {
    type: String,
    required: false,
    trim: true
  },
  // Public URL for accessing the image
  imageUrl: {
    type: String,
    required: true,
    trim: true
  },
  // Public URL for accessing the thumbnail
  thumbnailUrl: {
    type: String,
    required: false,
    trim: true
  },
  mimeType: {
    type: String,
    required: true,
    enum: ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']
  },
  size: {
    type: Number,
    required: true,
    max: [10 * 1024 * 1024, 'File size cannot exceed 10MB'] // 10MB limit
  },
  dimensions: {
    width: Number,
    height: Number
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isPinned: {
    type: Boolean,
    default: false
  },
  displayOrder: {
    type: Number,
    default: 0
  },
  category: {
    type: String,
    enum: ['slideshow', 'gallery', 'announcement', 'profile', 'other'],
    default: 'slideshow'
  },
  tags: [{
    type: String,
    trim: true,
    lowercase: true
  }],
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'approved' // Auto-approve for admin uploads
  },
  analytics: {
    views: {
      type: Number,
      default: 0
    },
    lastViewedAt: {
      type: Date,
      default: null
    }
  },
  metadata: {
    altText: {
      type: String,
      trim: true,
      maxlength: [200, 'Alt text cannot be more than 200 characters']
    },
    photographer: {
      type: String,
      trim: true,
      maxlength: [100, 'Photographer name cannot be more than 100 characters']
    },
    location: {
      type: String,
      trim: true,
      maxlength: [100, 'Location cannot be more than 100 characters']
    },
    dateTaken: {
      type: Date,
      default: null
    },
    // S3 specific fields
    s3Key: {
      type: String,
      trim: true
    },
    s3ThumbnailKey: {
      type: String,
      trim: true
    },
    s3Bucket: {
      type: String,
      trim: true,
      default: process.env.AWS_S3_BUCKET_NAME
    },
    s3Region: {
      type: String,
      trim: true,
      default: process.env.AWS_REGION
    },
    storageType: {
      type: String,
      enum: ['filesystem', 's3', 'gridfs'],
      default: 'filesystem'
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for file size in readable format
photoSchema.virtual('readableSize').get(function() {
  const bytes = this.size;
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
});

// Virtual for aspect ratio
photoSchema.virtual('aspectRatio').get(function() {
  if (!this.dimensions || !this.dimensions.width || !this.dimensions.height) return null;
  return (this.dimensions.width / this.dimensions.height).toFixed(2);
});

// Virtual for storage type
photoSchema.virtual('storageType').get(function() {
  if (this.metadata && this.metadata.storageType) {
    return this.metadata.storageType;
  }
  
  // Auto-detect based on other fields
  if (this.metadata && this.metadata.s3Key) {
    return 's3';
  }
  
  if (this.imageUrl && this.imageUrl.includes('s3.amazonaws.com')) {
    return 's3';
  }
  
  return 'filesystem';
});

// Indexes for efficient queries
photoSchema.index({ isActive: 1, displayOrder: 1 });
photoSchema.index({ category: 1, isActive: 1 });
photoSchema.index({ uploadedBy: 1, createdAt: -1 });
photoSchema.index({ status: 1, createdAt: -1 });
photoSchema.index({ tags: 1 });

// Text index for search
photoSchema.index({
  title: 'text',
  description: 'text',
  'metadata.altText': 'text',
  'metadata.photographer': 'text',
  'metadata.location': 'text'
});

// Pre-save middleware
photoSchema.pre('save', function(next) {
  // Auto-increment display order if not set
  if (this.isNew && this.displayOrder === 0) {
    this.displayOrder = Date.now();
  }
  
  // Ensure required file paths are present
  if (!this.imagePath) {
    return next(new Error('Photo must have an imagePath'));
  }
  
  if (!this.imageUrl) {
    return next(new Error('Photo must have an imageUrl'));
  }
  
  next();
});

// Instance methods
photoSchema.methods.incrementViews = function() {
  this.analytics.views += 1;
  this.analytics.lastViewedAt = new Date();
  return this.save();
};

photoSchema.methods.updateOrder = function(newOrder) {
  this.displayOrder = newOrder;
  return this.save();
};

photoSchema.methods.toggleActive = function() {
  this.isActive = !this.isActive;
  return this.save();
};

// S3 specific methods
photoSchema.methods.isS3Stored = function() {
  return this.storageType === 's3' || 
         (this.metadata && this.metadata.s3Key) || 
         (this.imageUrl && this.imageUrl.includes('s3.amazonaws.com'));
};

photoSchema.methods.getS3Key = function() {
  return this.metadata?.s3Key || this.imagePath;
};

photoSchema.methods.getS3ThumbnailKey = function() {
  return this.metadata?.s3ThumbnailKey || this.thumbnailPath;
};

photoSchema.methods.getS3Url = function() {
  if (this.isS3Stored() && this.metadata?.s3Bucket && this.metadata?.s3Region) {
    const s3Key = this.getS3Key();
    return `https://${this.metadata.s3Bucket}.s3.${this.metadata.s3Region}.amazonaws.com/${s3Key}`;
  }
  return this.imageUrl;
};

photoSchema.methods.getS3ThumbnailUrl = function() {
  if (this.isS3Stored() && this.metadata?.s3Bucket && this.metadata?.s3Region) {
    const s3ThumbnailKey = this.getS3ThumbnailKey();
    if (s3ThumbnailKey) {
      return `https://${this.metadata.s3Bucket}.s3.${this.metadata.s3Region}.amazonaws.com/${s3ThumbnailKey}`;
    }
  }
  return this.thumbnailUrl;
};

// Static methods
photoSchema.statics.getActivePhotos = function(category = null, limit = 50) {
  const query = { isActive: true };
  if (category) query.category = category;
  
  return this.find(query)
    .populate('uploadedBy', 'name profile.department')
    .sort({ isPinned: -1, displayOrder: 1 })
    .limit(limit);
};

photoSchema.statics.getSlideshowPhotos = function() {
  return this.find({ 
    isActive: true, 
    category: 'slideshow',
    status: 'approved'
  })
    .populate('uploadedBy', 'name')
    .sort({ isPinned: -1, displayOrder: 1 })
    .limit(20);
};

photoSchema.statics.getS3Photos = function(category = null, limit = 50) {
  const query = { 
    isActive: true,
    $or: [
      { 'metadata.s3Key': { $exists: true } },
      { 'metadata.storageType': 's3' },
      { imageUrl: { $regex: 's3\\.amazonaws\\.com', $options: 'i' } }
    ]
  };
  if (category) query.category = category;
  
  return this.find(query)
    .populate('uploadedBy', 'name profile.department')
    .sort({ isPinned: -1, displayOrder: 1 })
    .limit(limit);
};

photoSchema.statics.reorderPhotos = function(photoOrders) {
  const operations = photoOrders.map(item => ({
    updateOne: {
      filter: { _id: item.id },
      update: { displayOrder: item.order }
    }
  }));
  
  return this.bulkWrite(operations);
};

photoSchema.statics.getPhotosByUser = function(userId, options = {}) {
  const { status = null, limit = 20, skip = 0 } = options;
  
  const query = { uploadedBy: userId };
  if (status) query.status = status;
  
  return this.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

photoSchema.statics.getPhotoStats = async function() {
  try {
    // Use simple counts for better performance
    const [total, approved, pending, rejected] = await Promise.all([
      this.countDocuments(),
      this.countDocuments({ status: 'approved' }),
      this.countDocuments({ status: 'pending' }),
      this.countDocuments({ status: 'rejected' })
    ]);

    return [{
      totalPhotos: total,
      totalSize: 0, // Skip size calculation for speed
      statusBreakdown: [
        { status: 'approved', count: approved, size: 0 },
        { status: 'pending', count: pending, size: 0 },
        { status: 'rejected', count: rejected, size: 0 }
      ]
    }];
  } catch (error) {
    console.error('Photo stats error:', error);
    return [{
      totalPhotos: 0,
      totalSize: 0,
      statusBreakdown: []
    }];
  }
};

module.exports = mongoose.model('Photo', photoSchema);