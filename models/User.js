const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please provide a name'],
    trim: true,
    maxlength: [50, 'Name cannot be more than 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Please provide an email'],
    unique: true,
    lowercase: true,
    match: [
      /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
      'Please provide a valid email'
    ]
  },
  // Password field removed - using OTP authentication only
  // password field kept for backward compatibility with admin users
  password: {
    type: String,
    required: false, // No longer required - OTP auth used
    minlength: [6, 'Password must be at least 6 characters'],
    select: false // Don't return password in queries by default
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  age: {
    type: Number,
    required: [true, 'Please provide your age'],
    min: [18, 'Must be at least 18 years old'],
    max: [100, 'Invalid age']
  },
  phone: {
    type: String,
    required: [true, 'Please provide a phone number'],
    trim: true,
    match: [/^[\+]?[1-9][\d]{0,15}$/, 'Please provide a valid phone number']
  },
  department: {
    type: String,
    required: [true, 'Please provide your department'],
    trim: true,
    validate: {
      validator: async function(value) {
        // Allow admin users to have any department for backward compatibility
        if (this.role === 'admin') {
          return true;
        }
        
        // Check if department exists in Department collection
        const Department = require('./Department');
        const dept = await Department.findOne({ 
          name: value, 
          isActive: true 
        });
        return dept !== null;
      },
      message: 'Please select a valid active department'
    }
  },
  profile: {
    position: {
      type: String,
      trim: true
    },
    avatar: {
      type: String,
      default: null
    },
    bio: {
      type: String,
      maxlength: [500, 'Bio cannot be more than 500 characters'],
      trim: true
    }
  },
  preferences: {
    notifications: {
      email: {
        type: Boolean,
        default: true
      },
      push: {
        type: Boolean,
        default: true
      },
      announcements: {
        type: Boolean,
        default: true
      },
      benefits: {
        type: Boolean,
        default: true
      },
      bookings: {
        type: Boolean,
        default: true
      }
    },
    theme: {
      type: String,
      enum: ['light', 'dark', 'auto'],
      default: 'auto'
    }
  },
  lastLogin: {
    type: Date,
    default: null
  },

  resetPasswordToken: {
    type: String,
    default: null
  },
  resetPasswordExpire: {
    type: Date,
    default: null
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for user's full profile
userSchema.virtual('fullProfile').get(function() {
  return {
    ...this.profile,
    name: this.name,
    email: this.email,
    age: this.age,
    phone: this.phone,
    department: this.department,
    role: this.role
  };
});



// Indexes for better query performance
userSchema.index({ role: 1 });
userSchema.index({ isActive: 1 });
userSchema.index({ department: 1 });
userSchema.index({ email: 1, isActive: 1 });

// Email domain validation
userSchema.pre('save', function(next) {
  // Validate email domain for new users (except exception email)
  if (this.isNew && this.role === 'user') {
    const allowedEmail = 'omarhosny120@gmail.com';
    const allowedDomain = '@mcsholding.com';
    
    if (this.email !== allowedEmail && !this.email.endsWith(allowedDomain)) {
      return next(new Error('Only @mcsholding.com email addresses are allowed for registration'));
    }
  }
  next();
});

// Hash password before saving (for admin users)
userSchema.pre('save', async function(next) {
  // Only hash password if it's modified or new and password exists
  if (!this.password || !this.isModified('password')) return next();
  
  try {
    // Hash password with cost of 12
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Update lastLogin timestamp
userSchema.pre('save', function(next) {
  if (this.isNew || this.isModified('lastLogin')) {
    this.lastLogin = new Date();
  }
  next();
});

// Instance method to check password
userSchema.methods.checkPassword = async function(candidatePassword) {
  try {
    return await bcrypt.compare(candidatePassword, this.password);
  } catch (error) {
    throw new Error('Password comparison failed');
  }
};

// Instance method to generate JWT token (30 days for OTP sessions)
userSchema.methods.generateToken = function() {
  return jwt.sign(
    { 
      id: this._id, 
      email: this.email, 
      role: this.role,
      name: this.name,
      department: this.department
    },
    process.env.JWT_SECRET || 'mcs-portal-secret-key',
    { 
      expiresIn: process.env.JWT_EXPIRE || '30d' // 30 days for OTP sessions
    }
  );
};

// Instance method to generate refresh token
userSchema.methods.generateRefreshToken = function() {
  return jwt.sign(
    { 
      id: this._id, 
      type: 'refresh' 
    },
    process.env.JWT_REFRESH_SECRET || 'mcs-portal-refresh-secret-key',
    { 
      expiresIn: process.env.JWT_REFRESH_EXPIRE || '30d' 
    }
  );
};



// Static method to authenticate user with password (admin only)
userSchema.statics.getAuthenticated = async function(email, password) {
  const user = await this.findOne({ email, isActive: true }).select('+password');
  
  if (!user || !user.password) {
    throw new Error('Invalid credentials');
  }
  
  // Check password
  const isMatch = await user.checkPassword(password);
  
  if (!isMatch) {
    throw new Error('Invalid credentials');
  }
  
  // Update last login without triggering validation
  await this.updateOne(
    { _id: user._id },
    { lastLogin: new Date() },
    { runValidators: false }
  );
  
  // Set lastLogin on the user object for return
  user.lastLogin = new Date();
  
  return user;
};

// Static method to authenticate user with OTP
userSchema.statics.authenticateWithOTP = async function(email) {
  const user = await this.findOne({ 
    email: email.toLowerCase(), 
    isActive: true 
  });
  
  if (!user) {
    throw new Error('User not found');
  }
  
  // Update last login without triggering validation
  await this.updateOne(
    { _id: user._id },
    { lastLogin: new Date() },
    { runValidators: false }
  );
  
  // Set lastLogin on the user object for return
  user.lastLogin = new Date();
  
  return user;
};

// Static method to validate email domain for registration
userSchema.statics.validateEmailDomain = function(email) {
  const allowedEmail = 'omarhosny120@gmail.com';
  const allowedDomain = '@mcsholding.com';
  
  return email === allowedEmail || email.endsWith(allowedDomain);
};

// Static method to search users by name, email, or department
userSchema.statics.searchUsers = async function(query, options = {}) {
  const {
    limit = 20,
    skip = 0,
    department = null,
    excludeIds = [],
    includeInactive = false
  } = options;
  
  const searchRegex = new RegExp(query, 'i');
  const searchCriteria = {
    $and: [
      {
        $or: [
          { name: searchRegex },
          { email: searchRegex },
          { department: searchRegex }
        ]
      },
      includeInactive ? {} : { isActive: true },
      department ? { department } : {},
      excludeIds.length > 0 ? { _id: { $nin: excludeIds } } : {}
    ].filter(condition => Object.keys(condition).length > 0)
  };
  
  return await this.find(searchCriteria)
    .select('name email department phone profile.position')
    .sort({ name: 1 })
    .skip(skip)
    .limit(limit);
};

// Static method to get users by department
userSchema.statics.getUsersByDepartment = async function(department, options = {}) {
  const { limit = 50, skip = 0 } = options;
  
  return await this.find({ 
    department, 
    isActive: true 
  })
    .select('name email department phone profile.position')
    .sort({ name: 1 })
    .skip(skip)
    .limit(limit);
};

// Static method to get all departments with user counts
userSchema.statics.getDepartmentStats = async function() {
  return await this.aggregate([
    { $match: { isActive: true } },
    { 
      $group: {
        _id: '$department',
        count: { $sum: 1 },
        users: { 
          $push: {
            name: '$name',
            email: '$email',
            position: '$profile.position'
          }
        }
      }
    },
    { $sort: { _id: 1 } }
  ]);
};

// Static method to create default admin user
userSchema.statics.createDefaultAdmin = async function() {
  try {
    const adminExists = await this.findOne({ role: 'admin' });
    if (!adminExists) {
      const defaultAdmin = new this({
        name: 'Admin User',
        email: 'admin@company.com',
        password: 'admin123',
        role: 'admin',
        profile: {
          department: 'IT',
          position: 'System Administrator'
        }
      });
      
      await defaultAdmin.save();
      console.log('Default admin user created');
      console.log('Email: admin@company.com');
      console.log('Password: admin123');
    }
  } catch (error) {
    console.error('Error creating default admin:', error);
  }
};

module.exports = mongoose.model('User', userSchema);