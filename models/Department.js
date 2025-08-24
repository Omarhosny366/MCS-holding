const mongoose = require('mongoose');

const departmentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please provide a department name'],
    trim: true,
    unique: true,
    maxlength: [100, 'Department name cannot be more than 100 characters']
  },
  code: {
    type: String,
    required: [true, 'Please provide a department code'],
    trim: true,
    unique: true,
    uppercase: true,
    maxlength: [10, 'Department code cannot be more than 10 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot be more than 500 characters']
  },
  status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active'
  },
  parentDepartment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
    default: null
  },
  manager: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  budget: {
    annual: {
      type: Number,
      default: null
    },
    currency: {
      type: String,
      default: 'USD'
    }
  },
  location: {
    building: {
      type: String,
      trim: true
    },
    floor: {
      type: String,
      trim: true
    },
    office: {
      type: String,
      trim: true
    }
  },
  contact: {
    email: {
      type: String,
      trim: true,
      lowercase: true
    },
    phone: {
      type: String,
      trim: true
    },
    extension: {
      type: String,
      trim: true
    }
  },
  metadata: {
    color: {
      type: String,
      default: '#2563eb' // Default blue color
    },
    icon: {
      type: String,
      default: 'fas fa-building'
    },
    displayOrder: {
      type: Number,
      default: 0
    }
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  analytics: {
    employeeCount: {
      type: Number,
      default: 0
    },
    lastUpdated: {
      type: Date,
      default: Date.now
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for sub-departments
departmentSchema.virtual('subDepartments', {
  ref: 'Department',
  localField: '_id',
  foreignField: 'parentDepartment'
});

// Virtual for employees in this department
departmentSchema.virtual('employees', {
  ref: 'User',
  localField: 'name',
  foreignField: 'profile.department'
});

// Indexes for better performance
departmentSchema.index({ name: 1 });
departmentSchema.index({ code: 1 });
departmentSchema.index({ status: 1 });
departmentSchema.index({ parentDepartment: 1 });
departmentSchema.index({ createdBy: 1 });
departmentSchema.index({ 'metadata.displayOrder': 1 });

// Text index for searching
departmentSchema.index({ 
  name: 'text', 
  description: 'text', 
  code: 'text' 
});

// Instance method to get employee count
departmentSchema.methods.updateEmployeeCount = async function() {
  const User = mongoose.model('User');
  const count = await User.countDocuments({ 
    'profile.department': this.name,
    status: { $ne: 'deleted' }
  });
  
  this.analytics.employeeCount = count;
  this.analytics.lastUpdated = new Date();
  return this.save();
};

// Instance method to check if department can be deleted
departmentSchema.methods.canDelete = async function() {
  const User = mongoose.model('User');
  
  // Check if there are employees in this department
  const employeeCount = await User.countDocuments({ 
    'profile.department': this.name,
    status: { $ne: 'deleted' }
  });
  
  if (employeeCount > 0) {
    return { 
      canDelete: false, 
      reason: `Cannot delete department with ${employeeCount} employee(s). Please reassign employees first.`
    };
  }
  
  // Check if there are sub-departments
  const subDepartmentCount = await this.constructor.countDocuments({
    parentDepartment: this._id
  });
  
  if (subDepartmentCount > 0) {
    return { 
      canDelete: false, 
      reason: `Cannot delete department with ${subDepartmentCount} sub-department(s). Please reorganize structure first.`
    };
  }
  
  return { canDelete: true, reason: null };
};

// Static method to get active departments
departmentSchema.statics.getActive = function(options = {}) {
  const {
    includeEmployeeCount = false,
    sortBy = 'displayOrder'
  } = options;
  
  let query = this.find({ status: 'active' });
  
  // Sort options
  if (sortBy === 'name') {
    query = query.sort({ name: 1 });
  } else if (sortBy === 'displayOrder') {
    query = query.sort({ 'metadata.displayOrder': 1, name: 1 });
  } else if (sortBy === 'created') {
    query = query.sort({ createdAt: -1 });
  }
  
  if (includeEmployeeCount) {
    query = query.populate('employees', null, null, { count: true });
  }
  
  return query;
};

// Static method to get department hierarchy
departmentSchema.statics.getHierarchy = function() {
  return this.aggregate([
    { $match: { status: 'active' } },
    {
      $lookup: {
        from: 'departments',
        localField: '_id',
        foreignField: 'parentDepartment',
        as: 'children'
      }
    },
    {
      $match: {
        parentDepartment: null // Start with root departments
      }
    },
    {
      $sort: { 'metadata.displayOrder': 1, name: 1 }
    }
  ]);
};

// Static method to update all employee counts
departmentSchema.statics.updateAllEmployeeCounts = async function() {
  const departments = await this.find();
  const updatePromises = departments.map(dept => dept.updateEmployeeCount());
  return Promise.all(updatePromises);
};

// Static method to initialize default departments
departmentSchema.statics.initializeDefaults = async function() {
  try {
    const existingDepartments = await this.countDocuments();
    if (existingDepartments === 0) {
      // Get the default admin user to use as createdBy
      const User = require('./User');
      const adminUser = await User.findOne({ role: 'admin' });
      
      if (!adminUser) {
        console.log('No admin user found, skipping default departments creation');
        return;
      }

      const defaultDepartments = [
        {
          name: 'Information Technology',
          code: 'IT',
          description: 'Responsible for technology infrastructure and software development',
          createdBy: adminUser._id,
          metadata: {
            color: '#2563eb',
            icon: 'fas fa-laptop-code',
            displayOrder: 1
          }
        },
        {
          name: 'Human Resources',
          code: 'HR',
          description: 'Manages employee relations, recruitment, and organizational development',
          createdBy: adminUser._id,
          metadata: {
            color: '#dc2626',
            icon: 'fas fa-users',
            displayOrder: 2
          }
        },
        {
          name: 'Finance',
          code: 'FIN',
          description: 'Handles financial planning, accounting, and budget management',
          createdBy: adminUser._id,
          metadata: {
            color: '#059669',
            icon: 'fas fa-chart-line',
            displayOrder: 3
          }
        },
        {
          name: 'Operations',
          code: 'OPS',
          description: 'Manages daily business operations and processes',
          createdBy: adminUser._id,
          metadata: {
            color: '#7c3aed',
            icon: 'fas fa-cogs',
            displayOrder: 4
          }
        },
        {
          name: 'Marketing',
          code: 'MKT',
          description: 'Responsible for marketing strategies and brand management',
          createdBy: adminUser._id,
          metadata: {
            color: '#ea580c',
            icon: 'fas fa-bullhorn',
            displayOrder: 5
          }
        }
      ];

      await this.insertMany(defaultDepartments);
      console.log(`✅ Created ${defaultDepartments.length} default departments`);
    } else {
      console.log(`ℹ️  Found ${existingDepartments} existing departments, skipping defaults creation`);
    }
  } catch (error) {
    console.error('Error creating default departments:', error);
  }
};

// Pre-save middleware
departmentSchema.pre('save', function(next) {
  // Ensure code is uppercase
  if (this.code) {
    this.code = this.code.toUpperCase();
  }
  
  // Set display order if not set
  if (this.isNew && !this.metadata.displayOrder) {
    this.metadata.displayOrder = Date.now();
  }
  
  next();
});

// Post-save middleware to update employee counts
departmentSchema.post('save', function(doc) {
  // Update employee count asynchronously
  doc.updateEmployeeCount().catch(err => {
    console.error('Error updating employee count for department:', err);
  });
});

// Pre-remove middleware
departmentSchema.pre('remove', async function(next) {
  try {
    const deleteCheck = await this.canDelete();
    if (!deleteCheck.canDelete) {
      const error = new Error(deleteCheck.reason);
      error.name = 'ValidationError';
      return next(error);
    }
    next();
  } catch (error) {
    next(error);
  }
});

// Post-remove middleware to clean up references
departmentSchema.post('remove', async function(doc) {
  try {
    // Remove references in users (set department to null or 'Other')
    const User = mongoose.model('User');
    await User.updateMany(
      { 'profile.department': doc.name },
      { $set: { 'profile.department': 'Other' } }
    );
    
    // Update any child departments to become root departments
    await doc.constructor.updateMany(
      { parentDepartment: doc._id },
      { $unset: { parentDepartment: 1 } }
    );
    
  } catch (error) {
    console.error('Error cleaning up after department deletion:', error);
  }
});

module.exports = mongoose.model('Department', departmentSchema);