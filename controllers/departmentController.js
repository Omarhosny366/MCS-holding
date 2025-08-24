const Department = require('../models/Department');
const User = require('../models/User');
const asyncHandler = require('express-async-handler');

// @desc    Get all departments (public - for signup)
// @route   GET /api/departments
// @access  Public
const getDepartments = asyncHandler(async (req, res) => {
  try {
    const departments = await Department.getActive({ 
      sortBy: 'displayOrder' 
    }).select('name code description metadata.color metadata.icon');
    
    res.status(200).json({
      success: true,
      count: departments.length,
      data: { departments }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching departments'
    });
  }
});

// @desc    Get department hierarchy
// @route   GET /api/departments/hierarchy
// @access  Public
const getDepartmentHierarchy = asyncHandler(async (req, res) => {
  try {
    const hierarchy = await Department.getHierarchy();
    
    res.status(200).json({
      success: true,
      data: { hierarchy }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching department hierarchy'
    });
  }
});

// ADMIN ENDPOINTS

// @desc    Get all departments (admin)
// @route   GET /api/admin/departments
// @access  Private/Admin
const getAdminDepartments = asyncHandler(async (req, res) => {
  const { 
    page = 1, 
    limit = 50, 
    status, 
    search,
    sortBy = 'displayOrder'
  } = req.query;
  
  const skip = (page - 1) * parseInt(limit);
  
  // Build query
  const query = {};
  if (status) query.status = status;
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } }
    ];
  }

  try {
    // Get departments with employee counts
    const departments = await Department.find(query)
      .populate('createdBy', 'name profile.department')
      .populate('manager', 'name profile.department')
      .sort(
        sortBy === 'name' ? { name: 1 } :
        sortBy === 'created' ? { createdAt: -1 } :
        { 'metadata.displayOrder': 1, name: 1 }
      )
      .limit(parseInt(limit))
      .skip(skip);

    // Update employee counts for each department
    const departmentsWithCounts = await Promise.all(
      departments.map(async (dept) => {
        const employeeCount = await User.countDocuments({ 
          'profile.department': dept.name,
          status: { $ne: 'deleted' }
        });
        
        const deptObj = dept.toObject();
        deptObj.employeeCount = employeeCount;
        return deptObj;
      })
    );

    const total = await Department.countDocuments(query);

    res.status(200).json({
      success: true,
      count: departments.length,
      pagination: {
        page: parseInt(page),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      },
      data: { departments: departmentsWithCounts }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching departments'
    });
  }
});

// @desc    Get single department (admin)
// @route   GET /api/admin/departments/:id
// @access  Private/Admin
const getAdminDepartment = asyncHandler(async (req, res) => {
  try {
    const department = await Department.findById(req.params.id)
      .populate('createdBy', 'name profile.department')
      .populate('manager', 'name profile.department profile.position')
      .populate('parentDepartment', 'name code');
    
    if (!department) {
      return res.status(404).json({
        success: false,
        message: 'Department not found'
      });
    }

    // Get employee count and recent employees
    const [employeeCount, recentEmployees, subDepartments] = await Promise.all([
      User.countDocuments({ 
        'profile.department': department.name,
        status: { $ne: 'deleted' }
      }),
      User.find({ 
        'profile.department': department.name,
        status: { $ne: 'deleted' }
      })
      .select('name profile.position createdAt')
      .sort({ createdAt: -1 })
      .limit(5),
      Department.find({ 
        parentDepartment: department._id,
        status: 'active'
      }).select('name code')
    ]);

    const departmentData = department.toObject();
    departmentData.employeeCount = employeeCount;
    departmentData.recentEmployees = recentEmployees;
    departmentData.subDepartments = subDepartments;

    res.status(200).json({
      success: true,
      data: { department: departmentData }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching department'
    });
  }
});

// @desc    Create new department
// @route   POST /api/admin/departments
// @access  Private/Admin
const createDepartment = asyncHandler(async (req, res) => {
  const { 
    name, 
    code, 
    description, 
    status = 'active',
    parentDepartment,
    manager,
    budget,
    location,
    contact,
    metadata = {}
  } = req.body;

  try {
    // Check if department with same name or code already exists
    const existingDept = await Department.findOne({
      $or: [
        { name: { $regex: `^${name}$`, $options: 'i' } },
        { code: code.toUpperCase() }
      ]
    });

    if (existingDept) {
      return res.status(400).json({
        success: false,
        message: 'Department with this name or code already exists'
      });
    }

    const department = await Department.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description?.trim(),
      status,
      parentDepartment: parentDepartment || null,
      manager: manager || null,
      budget,
      location,
      contact,
      metadata: {
        ...metadata,
        displayOrder: metadata.displayOrder || Date.now()
      },
      createdBy: req.user.id
    });

    await department.populate('createdBy', 'name profile.department');

    res.status(201).json({
      success: true,
      message: 'Department created successfully',
      data: { department }
    });
  } catch (error) {
    if (error.code === 11000) {
      // Duplicate key error
      const field = Object.keys(error.keyValue)[0];
      const value = error.keyValue[field];
      return res.status(400).json({
        success: false,
        message: `Department with ${field} '${value}' already exists`
      });
    }
    
    res.status(400).json({
      success: false,
      message: error.message || 'Error creating department'
    });
  }
});

// @desc    Update department
// @route   PUT /api/admin/departments/:id
// @access  Private/Admin
const updateDepartment = asyncHandler(async (req, res) => {
  try {
    const department = await Department.findById(req.params.id);
    
    if (!department) {
      return res.status(404).json({
        success: false,
        message: 'Department not found'
      });
    }

    // Check if name or code conflicts with another department
    if (req.body.name || req.body.code) {
      const conflictQuery = { _id: { $ne: req.params.id } };
      
      if (req.body.name) {
        conflictQuery.$or = [
          { name: { $regex: `^${req.body.name}$`, $options: 'i' } }
        ];
      }
      
      if (req.body.code) {
        if (!conflictQuery.$or) conflictQuery.$or = [];
        conflictQuery.$or.push({ code: req.body.code.toUpperCase() });
      }
      
      if (conflictQuery.$or) {
        const existingDept = await Department.findOne(conflictQuery);
        
        if (existingDept) {
          return res.status(400).json({
            success: false,
            message: 'Department with this name or code already exists'
          });
        }
      }
    }

    // If department name is being changed, update user profiles
    const oldName = department.name;
    const newName = req.body.name;
    
    // Update the department
    const updatedDepartment = await Department.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('createdBy', 'name profile.department');

    // If name changed, update all user profiles with this department
    if (newName && oldName !== newName) {
      await User.updateMany(
        { 'profile.department': oldName },
        { $set: { 'profile.department': newName } }
      );
    }

    res.status(200).json({
      success: true,
      message: 'Department updated successfully',
      data: { department: updatedDepartment }
    });
  } catch (error) {
    if (error.code === 11000) {
      const field = Object.keys(error.keyValue)[0];
      const value = error.keyValue[field];
      return res.status(400).json({
        success: false,
        message: `Department with ${field} '${value}' already exists`
      });
    }
    
    res.status(400).json({
      success: false,
      message: error.message || 'Error updating department'
    });
  }
});

// @desc    Delete department
// @route   DELETE /api/admin/departments/:id
// @access  Private/Admin
const deleteDepartment = asyncHandler(async (req, res) => {
  try {
    const department = await Department.findById(req.params.id);
    
    if (!department) {
      return res.status(404).json({
        success: false,
        message: 'Department not found'
      });
    }

    // Check if department can be deleted
    const deleteCheck = await department.canDelete();
    
    if (!deleteCheck.canDelete) {
      return res.status(400).json({
        success: false,
        message: deleteCheck.reason
      });
    }

    // Delete the department (pre-remove middleware will handle cleanup)
    await Department.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Department deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error deleting department'
    });
  }
});

// @desc    Update department display order
// @route   PUT /api/admin/departments/reorder
// @access  Private/Admin
const reorderDepartments = asyncHandler(async (req, res) => {
  const { departmentOrders } = req.body; // Array of { id, displayOrder }
  
  try {
    const updatePromises = departmentOrders.map(({ id, displayOrder }) => 
      Department.findByIdAndUpdate(
        id, 
        { 'metadata.displayOrder': displayOrder },
        { new: true }
      )
    );
    
    await Promise.all(updatePromises);
    
    res.status(200).json({
      success: true,
      message: 'Department order updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating department order'
    });
  }
});

// @desc    Get department statistics
// @route   GET /api/admin/departments/statistics
// @access  Private/Admin
const getDepartmentStatistics = asyncHandler(async (req, res) => {
  try {
    const [
      totalDepartments,
      activeDepartments,
      departmentEmployeeCounts,
      recentDepartments
    ] = await Promise.all([
      Department.countDocuments(),
      Department.countDocuments({ status: 'active' }),
      Department.aggregate([
        { $match: { status: 'active' } },
        {
          $lookup: {
            from: 'users',
            let: { deptName: '$name' },
            pipeline: [
              { 
                $match: { 
                  $expr: { $eq: ['$profile.department', '$$deptName'] },
                  status: { $ne: 'deleted' }
                } 
              },
              { $count: 'count' }
            ],
            as: 'employeeCount'
          }
        },
        {
          $project: {
            name: 1,
            code: 1,
            employeeCount: { $arrayElemAt: ['$employeeCount.count', 0] }
          }
        },
        { $sort: { employeeCount: -1 } },
        { $limit: 5 }
      ]),
      Department.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .select('name code status createdAt')
        .populate('createdBy', 'name')
    ]);

    const totalEmployees = await User.countDocuments({ 
      status: { $ne: 'deleted' } 
    });

    res.status(200).json({
      success: true,
      data: {
        overview: {
          totalDepartments,
          activeDepartments,
          totalEmployees,
          averageEmployeesPerDepartment: activeDepartments > 0 ? 
            Math.round(totalEmployees / activeDepartments) : 0
        },
        topDepartmentsBySize: departmentEmployeeCounts,
        recentDepartments
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching department statistics'
    });
  }
});

// @desc    Bulk update employee counts
// @route   POST /api/admin/departments/update-counts
// @access  Private/Admin
const updateEmployeeCounts = asyncHandler(async (req, res) => {
  try {
    await Department.updateAllEmployeeCounts();
    
    res.status(200).json({
      success: true,
      message: 'Employee counts updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating employee counts'
    });
  }
});

module.exports = {
  // Public endpoints
  getDepartments,
  getDepartmentHierarchy,
  
  // Admin endpoints
  getAdminDepartments,
  getAdminDepartment,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  reorderDepartments,
  getDepartmentStatistics,
  updateEmployeeCounts
};