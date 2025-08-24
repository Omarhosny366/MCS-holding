const mongoose = require('mongoose');
const crypto = require('crypto');

const otpSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, 'Email is required'],
    lowercase: true,
    trim: true,
    match: [
      /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
      'Please provide a valid email'
    ]
  },
  otp: {
    type: String,
    required: [true, 'OTP is required'],
    minlength: 6,
    maxlength: 6
  },
  purpose: {
    type: String,
    enum: ['signup', 'login', 'password_reset'],
    required: [true, 'OTP purpose is required']
  },
  attempts: {
    type: Number,
    default: 0,
    max: [5, 'Maximum 5 attempts allowed']
  },
  isUsed: {
    type: Boolean,
    default: false
  },
  expiresAt: {
    type: Date,
    required: true,
    default: () => new Date(Date.now() + 10 * 60 * 1000), // 10 minutes from now
    index: { expires: '0s' } // TTL index for automatic deletion
  }
}, {
  timestamps: true
});

// Index for efficient queries
otpSchema.index({ email: 1, purpose: 1 });
otpSchema.index({ otp: 1, email: 1 });

// Static method to generate and create OTP
otpSchema.statics.generateOTP = async function(email, purpose = 'login') {
  // Generate 6-digit OTP
  const otp = crypto.randomInt(100000, 999999).toString();
  
  // Delete any existing OTP for this email and purpose
  await this.deleteMany({ 
    email: email.toLowerCase(), 
    purpose,
    isUsed: false 
  });
  
  // Create new OTP
  const otpDoc = await this.create({
    email: email.toLowerCase(),
    otp,
    purpose,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000) // 10 minutes
  });
  
  return otpDoc;
};

// Static method to verify OTP
otpSchema.statics.verifyOTP = async function(email, otp, purpose = 'login') {
  const otpDoc = await this.findOne({
    email: email.toLowerCase(),
    otp,
    purpose,
    isUsed: false,
    expiresAt: { $gt: new Date() }
  });
  
  if (!otpDoc) {
    // Increment attempts for existing OTP
    await this.updateOne(
      { 
        email: email.toLowerCase(), 
        purpose,
        isUsed: false,
        expiresAt: { $gt: new Date() }
      },
      { $inc: { attempts: 1 } }
    );
    
    throw new Error('Invalid or expired OTP');
  }
  
  // Check if maximum attempts exceeded
  if (otpDoc.attempts >= 4) { // 4 previous + this attempt = 5 total
    otpDoc.isUsed = true;
    await otpDoc.save();
    throw new Error('Maximum OTP attempts exceeded. Please request a new OTP.');
  }
  
  // Mark OTP as used
  otpDoc.isUsed = true;
  await otpDoc.save();
  
  return otpDoc;
};

// Static method to check if email has active OTP
otpSchema.statics.hasActiveOTP = async function(email, purpose = 'login') {
  const activeOTP = await this.findOne({
    email: email.toLowerCase(),
    purpose,
    isUsed: false,
    expiresAt: { $gt: new Date() }
  });
  
  return !!activeOTP;
};

// Static method to clean up expired OTPs (called by cleanup job)
otpSchema.statics.cleanupExpired = async function() {
  const result = await this.deleteMany({
    $or: [
      { expiresAt: { $lte: new Date() } },
      { isUsed: true }
    ]
  });
  
  console.log(`🧹 Cleaned up ${result.deletedCount} expired/used OTPs`);
  return result.deletedCount;
};

// Instance method to check if OTP is expired
otpSchema.methods.isExpired = function() {
  return new Date() > this.expiresAt;
};

// Instance method to get remaining time
otpSchema.methods.getRemainingTime = function() {
  const now = new Date();
  const expires = new Date(this.expiresAt);
  const remaining = expires - now;
  
  if (remaining <= 0) return 0;
  
  return Math.ceil(remaining / 1000); // Return seconds
};

// Pre-save middleware to ensure OTP is always 6 digits
otpSchema.pre('save', function(next) {
  if (this.isNew || this.isModified('otp')) {
    // Ensure OTP is exactly 6 digits
    if (this.otp.length !== 6 || !/^\d{6}$/.test(this.otp)) {
      return next(new Error('OTP must be exactly 6 digits'));
    }
  }
  next();
});

module.exports = mongoose.model('OTP', otpSchema);
