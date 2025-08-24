const express = require('express');
const {
  getDashboardStats,
  getRecentActivity,
  getSystemHealth
} = require('../controllers/adminController');

const {
  getAdminDepartments,
  getAdminDepartment,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  reorderDepartments,
  getDepartmentStatistics,
  updateEmployeeCounts
} = require('../controllers/departmentController');

const { protect, admin } = require('../middleware/auth');

const router = express.Router();

// All routes are admin-protected
router.use(protect, admin);

// Dashboard routes
router.get('/dashboard/stats', getDashboardStats);
router.get('/dashboard/activity', getRecentActivity);
router.get('/dashboard/health', getSystemHealth);

// Department admin routes
router.get('/departments', getAdminDepartments);
router.post('/departments', createDepartment);
router.get('/departments/statistics', getDepartmentStatistics);
router.put('/departments/reorder', reorderDepartments);
router.post('/departments/update-counts', updateEmployeeCounts);
router.get('/departments/:id', getAdminDepartment);
router.put('/departments/:id', updateDepartment);
router.delete('/departments/:id', deleteDepartment);

module.exports = router;
