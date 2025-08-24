const express = require('express');
const {
  sendSignupOTP,
  verifySignupOTP,
  sendLoginOTP,
  verifyLoginOTP,
  adminLogin,
  logout,
  getMe,
  updateProfile,
  changePassword,
  refreshToken,
  verifyToken,
  searchUsers,
  getUsersByDepartment,
  getDepartmentStats
} = require('../controllers/authController');

const {
  protect,
  admin,
  rateLimitAuth,
  validateFields,
  validateEmail,
  validatePassword
} = require('../middleware/auth');

const router = express.Router();

// Public routes - OTP-based authentication
router.post('/signup', 
  rateLimitAuth(3, 15 * 60 * 1000), // 3 attempts per 15 minutes
  validateFields(['name', 'email', 'age', 'phone', 'department']),
  validateEmail,
  sendSignupOTP
);

router.post('/verify-signup',
  rateLimitAuth(5, 10 * 60 * 1000), // 5 attempts per 10 minutes
  validateFields(['email', 'otp', 'name', 'age', 'phone', 'department']),
  validateEmail,
  verifySignupOTP
);

router.post('/login',
  rateLimitAuth(10, 5 * 60 * 1000), // 10 attempts per 5 minutes
  validateFields(['email']),
  validateEmail,
  sendLoginOTP
);

router.post('/verify-login',
  rateLimitAuth(5, 10 * 60 * 1000), // 5 attempts per 10 minutes
  validateFields(['email', 'otp']),
  validateEmail,
  verifyLoginOTP
);

// Admin login with password (legacy support)
router.post('/admin-login',
  rateLimitAuth(3, 15 * 60 * 1000), // 3 attempts per 15 minutes
  validateFields(['email', 'password']),
  validateEmail,
  validatePassword,
  adminLogin
);

router.post('/refresh', refreshToken);

// Backward compatibility routes
router.post('/register', 
  rateLimitAuth(3, 15 * 60 * 1000),
  validateFields(['name', 'email', 'age', 'phone', 'department']),
  validateEmail,
  sendSignupOTP
);

// Protected routes
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);
router.get('/verify', protect, verifyToken);

router.put('/profile',
  protect,
  updateProfile
);

router.put('/password',
  protect,
  rateLimitAuth(3, 60 * 60 * 1000), // 3 attempts per hour
  validateFields(['currentPassword', 'newPassword']),
  validatePassword,
  changePassword
);

// User search and department management routes
router.get('/search-users', protect, searchUsers);
router.get('/users/department/:department', protect, getUsersByDepartment);
router.get('/departments/stats', protect, getDepartmentStats);

// Admin only routes (for future user management)
router.get('/users', protect, admin, async (req, res) => {
  try {
    const User = require('../models/User');
    const users = await User.find({ isActive: true })
      .select('-password')
      .sort({ createdAt: -1 });
    
    res.status(200).json({
      success: true,
      count: users.length,
      data: { users }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

router.put('/users/:userId/role', protect, admin, async (req, res) => {
  try {
    const User = require('../models/User');
    const { role } = req.body;
    
    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role. Must be user or admin'
      });
    }
    
    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { role },
      { new: true, runValidators: true }
    ).select('-password');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'User role updated successfully',
      data: { user }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

router.put('/users/:userId/status', protect, admin, async (req, res) => {
  try {
    const User = require('../models/User');
    const { isActive } = req.body;
    
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'isActive must be a boolean value'
      });
    }
    
    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { isActive },
      { new: true, runValidators: true }
    ).select('-password');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }
    
    res.status(200).json({
      success: true,
      message: `User ${isActive ? 'activated' : 'deactivated'} successfully`,
      data: { user }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// Health check endpoint
router.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Auth service is healthy',
    timestamp: new Date().toISOString()
  });
});

// Emergency admin unlock endpoint
router.post('/unlock-admin', async (req, res) => {
  try {
    const { adminKey } = req.body;
    
    if (adminKey !== 'mcs-unlock-2024') {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    const User = require('../models/User');
    
    // Since login attempt limitations are removed, no unlocking needed
    const result = { modifiedCount: 0, acknowledged: true };

    res.status(200).json({
      success: true,
      message: 'Admin account unlocked successfully',
      data: { modifiedCount: result.modifiedCount }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error unlocking admin account',
      error: error.message
    });
  }
});

// Create new admin user endpoint
router.post('/create-admin', async (req, res) => {
  try {
    const { adminKey, email, password, name } = req.body;
    
    if (adminKey !== 'mcs-create-admin-2024') {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    const User = require('../models/User');
    const bcrypt = require('bcryptjs');
    
    const adminEmail = email || 'admin@mcs.com';
    const adminPassword = password || 'Admin@2024';
    const adminName = name || 'MCS Admin';
    
    // Check if user exists
    let user = await User.findOne({ email: adminEmail });
    
    if (user) {
      // Update existing user to admin and unlock
      await User.updateOne(
        { email: adminEmail },
        { 
          role: 'admin',
          isActive: true
        }
      );
      
      return res.status(200).json({
        success: true,
        message: 'Updated existing user to admin',
        data: { 
          email: adminEmail,
          password: adminPassword,
          action: 'updated'
        }
      });
    }
    
    // Create new admin user
    const hashedPassword = await bcrypt.hash(adminPassword, 12);
    
    const newAdmin = new User({
      name: adminName,
      email: adminEmail,
      password: hashedPassword,
      age: 30, // Default age for admin
      phone: '+1234567890', // Default phone for admin
      department: 'Administration',
      role: 'admin',
      isActive: true,
      profile: {
        position: 'System Administrator'
      }
    });
    
    await newAdmin.save();
    
    res.status(201).json({
      success: true,
      message: 'New admin user created successfully',
      data: { 
        email: adminEmail,
        password: adminPassword,
        action: 'created'
      }
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating admin user',
      error: error.message
    });
  }
});

module.exports = router;