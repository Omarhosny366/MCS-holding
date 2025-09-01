const User = require('../models/User');
const Department = require('../models/Department');
const asyncHandler = require('express-async-handler');

// @desc    Search users for invitations
// @route   GET /api/users/search?q=searchterm&department=dept
// @access  Private
const searchUsers = asyncHandler(async (req, res) => {
  try {
    const { q, department, limit = 20 } = req.query;
    
    if (!q || q.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Search query must be at least 2 characters long'
      });
    }

    // Use the User model's built-in search method
    const users = await User.searchUsers(q.trim(), {
      limit: parseInt(limit),
      department: department || null,
      excludeIds: req.user ? [req.user._id] : [], // Exclude current user
      includeInactive: false
    });

    // Format response
    const formattedUsers = users.map(user => ({
      id: user._id,
      name: user.name,
      email: user.email,
      department: user.department,
      position: user.profile?.position || '',
      phone: user.phone || '' // Use phone from main field, not profile.phone
    }));

    res.json({
      success: true,
      data: {
        users: formattedUsers,
        count: formattedUsers.length,
        query: q.trim(),
        department: department || null
      }
    });

  } catch (error) {
    console.error('Error searching users:', error);
    res.status(500).json({
      success: false,
      message: 'Error searching users'
    });
  }
});

// @desc    Get all departments for filtering
// @route   GET /api/departments/list
// @access  Private
const getDepartments = asyncHandler(async (req, res) => {
  try {
    const departments = await Department.find({ isActive: true })
      .select('name code')
      .sort({ name: 1 });

    res.json({
      success: true,
      data: departments.map(dept => ({
        id: dept._id,
        name: dept.name,
        code: dept.code
      }))
    });

  } catch (error) {
    console.error('Error getting departments:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching departments'
    });
  }
});

// @desc    Get users by department
// @route   GET /api/users/by-department/:department
// @access  Private  
const getUsersByDepartment = asyncHandler(async (req, res) => {
  try {
    const { department } = req.params;
    const { limit = 50 } = req.query;

    const users = await User.find({
      department: { $regex: department, $options: 'i' },
      isActive: { $ne: false }
    })
    .select('name email department profile.position profile.phone')
    .limit(parseInt(limit))
    .sort({ name: 1 });

    const formattedUsers = users.map(user => ({
      id: user._id,
      name: user.name,
      email: user.email,
      department: user.department,
      position: user.profile?.position || '',
      phone: user.profile?.phone || ''
    }));

    res.json({
      success: true,
      data: {
        users: formattedUsers,
        count: formattedUsers.length,
        department
      }
    });

  } catch (error) {
    console.error('Error getting users by department:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching users by department'
    });
  }
});

module.exports = {
  searchUsers,
  getDepartments,
  getUsersByDepartment
};
