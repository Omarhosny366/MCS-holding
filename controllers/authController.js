const User = require('../models/User');
const OTP = require('../models/OTP');
const emailService = require('../services/emailService');
const jwt = require('jsonwebtoken');
const asyncHandler = require('express-async-handler');

// @desc    Send OTP for signup
// @route   POST /api/auth/signup
// @access  Public
const sendSignupOTP = asyncHandler(async (req, res) => {
  const { name, email, age, phone, department } = req.body;

  // Validate required fields
  if (!name || !email || !age || !phone || !department) {
    return res.status(400).json({
      success: false,
      message: 'Please provide all required fields: name, email, age, phone, department'
    });
  }

  // Validate email domain
  if (!User.validateEmailDomain(email)) {
    return res.status(400).json({
      success: false,
      message: 'Only @mcsholding.com email addresses are allowed for registration'
    });
  }

  // Check if user already exists
  const userExists = await User.findOne({ email: email.toLowerCase() });
  if (userExists) {
    return res.status(400).json({
      success: false,
      message: 'User already exists with this email'
    });
  }

  try {
    // Generate and send OTP
    const otpDoc = await OTP.generateOTP(email, 'signup');
    await emailService.sendOTPEmail(email, otpDoc.otp, 'signup', name);

    // Store user data temporarily in session/cache (you might want to use Redis for this)
    // For now, we'll include it in the response but in production, store in secure session
    res.status(200).json({
      success: true,
      message: 'OTP sent to your email. Please verify to complete registration.',
      data: {
        email: email.toLowerCase(),
        otpExpires: otpDoc.expiresAt,
        // Don't include actual user data in response in production
        tempUserData: { name, age, phone, department }
      }
    });

  } catch (error) {
    console.error('Signup OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send verification code. Please try again.'
    });
  }
});

// @desc    Verify OTP and complete registration
// @route   POST /api/auth/verify-signup
// @access  Public
const verifySignupOTP = asyncHandler(async (req, res) => {
  const { email, otp, name, age, phone, department, position = '' } = req.body;

  // Validate required fields
  if (!email || !otp || !name || !age || !phone || !department) {
    return res.status(400).json({
      success: false,
      message: 'Please provide all required fields'
    });
  }

  try {
    // Verify OTP
    await OTP.verifyOTP(email, otp, 'signup');

    // Create user after OTP verification
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase(),
      age: parseInt(age),
      phone: phone.trim(),
      department: department.trim(),
      profile: {
        position: position.trim()
      }
    });

    // Generate tokens
    const token = user.generateToken();
    const refreshToken = user.generateRefreshToken();

    // Set refresh token as httpOnly cookie
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
    });

    res.status(201).json({
      success: true,
      message: 'Account created successfully! Welcome to MCS Holdings Portal.',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          age: user.age,
          phone: user.phone,
          department: user.department,
          role: user.role,
          profile: user.profile
        },
        token
      }
    });

  } catch (error) {
    console.error('Signup verification error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Invalid or expired verification code'
    });
  }
});

// @desc    Send OTP for login
// @route   POST /api/auth/login
// @access  Public
const sendLoginOTP = asyncHandler(async (req, res) => {
  const { email } = req.body;

  // Validate input
  if (!email) {
    return res.status(400).json({
      success: false,
      message: 'Please provide email address'
    });
  }

  try {
    // Check if user exists and is active
    const user = await User.findOne({ 
      email: email.toLowerCase(), 
      isActive: true 
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No account found with this email address'
      });
    }

    // Generate and send OTP
    const otpDoc = await OTP.generateOTP(email, 'login');
    await emailService.sendOTPEmail(email, otpDoc.otp, 'login', user.name);

    res.status(200).json({
      success: true,
      message: 'OTP sent to your email. Please check your inbox.',
      data: {
        email: email.toLowerCase(),
        otpExpires: otpDoc.expiresAt
      }
    });

  } catch (error) {
    console.error('Login OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send verification code. Please try again.'
    });
  }
});

// @desc    Verify OTP and login
// @route   POST /api/auth/verify-login
// @access  Public
const verifyLoginOTP = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;

  // Validate input
  if (!email || !otp) {
    return res.status(400).json({
      success: false,
      message: 'Please provide email and OTP'
    });
  }

  try {
    // Verify OTP
    await OTP.verifyOTP(email, otp, 'login');

    // Authenticate user
    const user = await User.authenticateWithOTP(email);

    // Generate tokens
    const token = user.generateToken();
    const refreshToken = user.generateRefreshToken();

    // Set refresh token as httpOnly cookie
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
    });

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          age: user.age,
          phone: user.phone,
          department: user.department,
          role: user.role,
          profile: user.profile,
          preferences: user.preferences,
          lastLogin: user.lastLogin
        },
        token
      }
    });

  } catch (error) {
    console.error('Login verification error:', error);
    res.status(401).json({
      success: false,
      message: error.message || 'Invalid or expired verification code'
    });
  }
});

// @desc    Admin login with password (legacy support)
// @route   POST /api/auth/admin-login
// @access  Public
const adminLogin = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Validate input
  if (!email || !password) {
    return res.status(400).json({
      success: false,
      message: 'Please provide email and password'
    });
  }

  try {
    // Get user with password field (admin only)
    const user = await User.getAuthenticated(email, password);

    if (user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin access required'
      });
    }

    // Generate tokens
    const token = user.generateToken();
    const refreshToken = user.generateRefreshToken();

    // Set refresh token as httpOnly cookie
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
    });

    res.status(200).json({
      success: true,
      message: 'Admin login successful',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          profile: user.profile,
          preferences: user.preferences,
          lastLogin: user.lastLogin
        },
        token
      }
    });

  } catch (error) {
    res.status(401).json({
      success: false,
      message: error.message
    });
  }
});

// @desc    Logout user
// @route   POST /api/auth/logout
// @access  Private
const logout = asyncHandler(async (req, res) => {
  // Clear refresh token cookie
  res.cookie('refreshToken', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    expires: new Date(0)
  });

  res.status(200).json({
    success: true,
    message: 'Logout successful'
  });
});

// @desc    Get current user profile
// @route   GET /api/auth/me
// @access  Private
const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  res.status(200).json({
    success: true,
    data: {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        age: user.age,
        phone: user.phone,
        department: user.department,
        role: user.role,
        profile: user.profile,
        preferences: user.preferences,
        lastLogin: user.lastLogin,
        createdAt: user.createdAt
      }
    }
  });
});

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, department, position, preferences } = req.body;

  const user = await User.findById(req.user.id);

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  // Update user fields
  if (name) user.name = name;
  if (phone !== undefined) user.phone = phone;
  if (department) user.department = department;
  if (position) user.profile.position = position;
  if (preferences) user.preferences = { ...user.preferences, ...preferences };

  await user.save();

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        age: user.age,
        phone: user.phone,
        department: user.department,
        role: user.role,
        profile: user.profile,
        preferences: user.preferences
      }
    }
  });
});

// @desc    Change password
// @route   PUT /api/auth/password
// @access  Private
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({
      success: false,
      message: 'Please provide current password and new password'
    });
  }

  // Get user with password
  const user = await User.findById(req.user.id).select('+password');

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  // Check current password
  const isMatch = await user.checkPassword(currentPassword);
  if (!isMatch) {
    return res.status(400).json({
      success: false,
      message: 'Current password is incorrect'
    });
  }

  // Validate new password
  if (newPassword.length < 6) {
    return res.status(400).json({
      success: false,
      message: 'New password must be at least 6 characters long'
    });
  }

  // Update password
  user.password = newPassword;
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Password changed successfully'
  });
});

// @desc    Refresh access token
// @route   POST /api/auth/refresh
// @access  Public (requires refresh token in cookie)
const refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken } = req.cookies;

  if (!refreshToken) {
    return res.status(401).json({
      success: false,
      message: 'No refresh token provided'
    });
  }

  try {
    // Verify refresh token
    const decoded = jwt.verify(
      refreshToken,
      process.env.JWT_REFRESH_SECRET || 'mcs-portal-refresh-secret-key'
    );

    // Get user
    const user = await User.findById(decoded.id);

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'User not found or inactive'
      });
    }

    // Generate new access token
    const token = user.generateToken();

    res.status(200).json({
      success: true,
      data: { token }
    });

  } catch (error) {
    // Clear invalid refresh token
    res.cookie('refreshToken', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      expires: new Date(0)
    });

    res.status(401).json({
      success: false,
      message: 'Invalid refresh token'
    });
  }
});

// @desc    Verify token (for frontend auth checks)
// @route   GET /api/auth/verify
// @access  Private
const verifyToken = asyncHandler(async (req, res) => {
  // If we reach here, the token is valid (middleware already verified it)
  res.status(200).json({
    success: true,
    data: {
      user: {
        id: req.user.id,
        email: req.user.email,
        role: req.user.role
      }
    }
  });
});

// @desc    Search users by name, email, or department
// @route   GET /api/auth/search-users
// @access  Private
const searchUsers = asyncHandler(async (req, res) => {
  const { q, department, limit = 20, skip = 0 } = req.query;

  if (!q || q.trim().length < 2) {
    return res.status(400).json({
      success: false,
      message: 'Search query must be at least 2 characters long'
    });
  }

  try {
    const users = await User.searchUsers(q.trim(), {
      limit: parseInt(limit),
      skip: parseInt(skip),
      department: department || null,
      excludeIds: [req.user.id] // Exclude current user from search
    });

    res.status(200).json({
      success: true,
      data: {
        users,
        count: users.length,
        query: q.trim(),
        filters: { department: department || null }
      }
    });

  } catch (error) {
    console.error('User search error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to search users'
    });
  }
});

// @desc    Get users by department
// @route   GET /api/auth/users/department/:department
// @access  Private
const getUsersByDepartment = asyncHandler(async (req, res) => {
  const { department } = req.params;
  const { limit = 50, skip = 0 } = req.query;

  try {
    const users = await User.getUsersByDepartment(department, {
      limit: parseInt(limit),
      skip: parseInt(skip)
    });

    res.status(200).json({
      success: true,
      data: {
        users,
        count: users.length,
        department
      }
    });

  } catch (error) {
    console.error('Get users by department error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get users by department'
    });
  }
});

// @desc    Get department statistics
// @route   GET /api/auth/departments/stats
// @access  Private (Admin only)
const getDepartmentStats = asyncHandler(async (req, res) => {
  // Check if user is admin
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Admin access required'
    });
  }

  try {
    const stats = await User.getDepartmentStats();

    res.status(200).json({
      success: true,
      data: {
        departments: stats,
        totalDepartments: stats.length,
        totalUsers: stats.reduce((sum, dept) => sum + dept.count, 0)
      }
    });

  } catch (error) {
    console.error('Department stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get department statistics'
    });
  }
});

module.exports = {
  // OTP-based authentication
  sendSignupOTP,
  verifySignupOTP,
  sendLoginOTP,
  verifyLoginOTP,
  
  // Legacy admin authentication
  adminLogin,
  
  // User management
  logout,
  getMe,
  updateProfile,
  changePassword,
  refreshToken,
  verifyToken,
  
  // User search and department management
  searchUsers,
  getUsersByDepartment,
  getDepartmentStats,
  
  // Legacy exports for backward compatibility
  register: sendSignupOTP, // Map old register to new signup
  login: sendLoginOTP      // Map old login to new OTP login
};