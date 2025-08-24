const mongoose = require('mongoose');

const quoteSchema = new mongoose.Schema({
  text: {
    type: String,
    required: [true, 'Please provide quote text'],
    trim: true,
    minlength: [10, 'Quote must be at least 10 characters'],
    maxlength: [500, 'Quote cannot be more than 500 characters']
  },
  author: {
    type: String,
    required: [true, 'Please provide author name'],
    trim: true,
    maxlength: [100, 'Author name cannot be more than 100 characters']
  },
  category: {
    type: String,
    enum: ['motivational', 'productivity', 'leadership', 'teamwork', 'success', 'innovation', 'inspiration'],
    default: 'motivational'
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'pending'],
    default: 'active'
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  tags: [{
    type: String,
    trim: true,
    lowercase: true
  }],
  reactions: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    type: {
      type: String,
      enum: ['heart', 'like', 'star', 'clap', 'thumbs_up', 'fire'],
      required: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  analytics: {
    views: {
      type: Number,
      default: 0
    },
    uniqueViews: {
      type: Number,
      default: 0
    },
    shares: {
      type: Number,
      default: 0
    },
    favorites: {
      type: Number,
      default: 0
    }
  },
  source: {
    type: String,
    trim: true,
    maxlength: [200, 'Source cannot be more than 200 characters']
  },
  language: {
    type: String,
    enum: ['en', 'ar', 'fr', 'es'],
    default: 'en'
  },
  isDaily: {
    type: Boolean,
    default: false
  },
  scheduledFor: {
    type: Date,
    default: null
  },
  displayOrder: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for total reactions count
quoteSchema.virtual('totalReactions').get(function() {
  return this.reactions ? this.reactions.length : 0;
});

// Virtual for reaction counts by type
quoteSchema.virtual('reactionCounts').get(function() {
  const counts = { 
    heart: 0, like: 0, star: 0, clap: 0, 
    thumbs_up: 0, fire: 0, total: 0 
  };
  
  if (this.reactions) {
    this.reactions.forEach(reaction => {
      counts[reaction.type] = (counts[reaction.type] || 0) + 1;
      counts.total += 1;
    });
  }
  
  return counts;
});

// Virtual for popularity score
quoteSchema.virtual('popularityScore').get(function() {
  const weights = {
    heart: 5,
    like: 3,
    star: 4,
    clap: 4,
    thumbs_up: 2,
    fire: 6
  };
  
  let score = 0;
  if (this.reactions) {
    this.reactions.forEach(reaction => {
      score += weights[reaction.type] || 1;
    });
  }
  
  return score + (this.analytics.views * 0.1) + (this.analytics.shares * 10);
});

// Virtual for trending score (recent reactions weighted more)
quoteSchema.virtual('trendingScore').get(function() {
  const now = new Date();
  const dayAgo = new Date(now - 24 * 60 * 60 * 1000);
  const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
  
  let score = 0;
  
  if (this.reactions) {
    this.reactions.forEach(reaction => {
      if (reaction.createdAt > dayAgo) {
        score += 10; // Recent reactions worth more
      } else if (reaction.createdAt > weekAgo) {
        score += 5;
      } else {
        score += 1;
      }
    });
  }
  
  return score;
});

// Indexes for better performance
quoteSchema.index({ status: 1, createdAt: -1 });
quoteSchema.index({ category: 1, status: 1 });
quoteSchema.index({ createdBy: 1, createdAt: -1 });
quoteSchema.index({ tags: 1 });
quoteSchema.index({ isDaily: 1, scheduledFor: 1 });
quoteSchema.index({ displayOrder: 1 });

// Text index for searching
quoteSchema.index({ 
  text: 'text', 
  author: 'text', 
  tags: 'text' 
});

// Instance method to add reaction
quoteSchema.methods.addReaction = function(userId, reactionType) {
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
quoteSchema.methods.removeReaction = function(userId) {
  this.reactions = this.reactions.filter(r => !r.user.equals(userId));
  return this.save();
};

// Instance method to toggle reaction
quoteSchema.methods.toggleReaction = function(userId, reactionType) {
  const existingReaction = this.reactions.find(r => r.user.equals(userId));
  
  if (existingReaction) {
    if (existingReaction.type === reactionType) {
      // Remove reaction if same type
      return this.removeReaction(userId);
    } else {
      // Change reaction type
      return this.addReaction(userId, reactionType);
    }
  } else {
    // Add new reaction
    return this.addReaction(userId, reactionType);
  }
};

// Instance method to increment views
quoteSchema.methods.incrementView = function(isUnique = false) {
  this.analytics.views += 1;
  if (isUnique) {
    this.analytics.uniqueViews += 1;
  }
  return this.save();
};

// Static method to get active quotes
quoteSchema.statics.getActive = function(options = {}) {
  const {
    limit = 20,
    skip = 0,
    category = null,
    sortBy = 'recent', // recent, popular, trending
    userId = null
  } = options;
  
  const query = { status: 'active' };
  if (category) query.category = category;
  
  let sortOptions = {};
  switch (sortBy) {
    case 'popular':
      // Sort by total reactions and views
      sortOptions = { 'reactions.length': -1, 'analytics.views': -1, createdAt: -1 };
      break;
    case 'trending':
      // Will need aggregation for this, simplified for now
      sortOptions = { createdAt: -1 };
      break;
    default:
      sortOptions = { createdAt: -1 };
  }
  
  const pipeline = [
    { $match: query },
    { $addFields: { 
      reactionCount: { $size: '$reactions' },
      userReaction: userId ? {
        $arrayElemAt: [
          { $filter: {
            input: '$reactions',
            cond: { $eq: ['$$this.user', new mongoose.Types.ObjectId(userId)] }
          }}, 0
        ]
      } : null
    }},
    { $sort: sortBy === 'popular' ? 
      { reactionCount: -1, 'analytics.views': -1, createdAt: -1 } : 
      { createdAt: -1 }
    },
    { $skip: skip },
    { $limit: limit },
    { $lookup: {
      from: 'users',
      localField: 'createdBy',
      foreignField: '_id',
      as: 'creator',
      pipeline: [{ $project: { name: 1, 'profile.department': 1 } }]
    }}
  ];
  
  return this.aggregate(pipeline);
};

// Static method to get random quote
quoteSchema.statics.getRandomQuote = function(category = null) {
  const matchQuery = { status: 'active' };
  if (category) matchQuery.category = category;
  
  return this.aggregate([
    { $match: matchQuery },
    { $sample: { size: 1 } },
    { $lookup: {
      from: 'users',
      localField: 'createdBy',
      foreignField: '_id',
      as: 'creator',
      pipeline: [{ $project: { name: 1 } }]
    }}
  ]);
};

// Static method to get daily quote
quoteSchema.statics.getDailyQuote = function() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  
  return this.findOne({
    status: 'active',
    isDaily: true,
    scheduledFor: { $gte: today, $lt: tomorrow }
  }).populate('createdBy', 'name profile.department');
};

// Static method to get trending quotes
quoteSchema.statics.getTrending = function(limit = 10) {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  
  return this.aggregate([
    { $match: { status: 'active' } },
    { $addFields: {
      recentReactions: {
        $size: {
          $filter: {
            input: '$reactions',
            cond: { $gte: ['$$this.createdAt', weekAgo] }
          }
        }
      },
      totalReactions: { $size: '$reactions' }
    }},
    { $addFields: {
      trendingScore: {
        $add: [
          { $multiply: ['$recentReactions', 10] },
          { $multiply: ['$totalReactions', 1] },
          { $multiply: ['$analytics.views', 0.1] }
        ]
      }
    }},
    { $match: { trendingScore: { $gt: 0 } } },
    { $sort: { trendingScore: -1, createdAt: -1 } },
    { $limit: limit },
    { $lookup: {
      from: 'users',
      localField: 'createdBy',
      foreignField: '_id',
      as: 'creator',
      pipeline: [{ $project: { name: 1 } }]
    }}
  ]);
};

// Pre-save middleware
quoteSchema.pre('save', function(next) {
  // Update display order if not set
  if (this.isNew && !this.displayOrder) {
    this.displayOrder = Date.now();
  }
  next();
});

module.exports = mongoose.model('Quote', quoteSchema);