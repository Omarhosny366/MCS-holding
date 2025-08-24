const express = require('express');
const {
  getDepartments,
  getDepartmentHierarchy
} = require('../controllers/departmentController');

const router = express.Router();

// Public routes (for signup and general access)
router.get('/', getDepartments);
router.get('/hierarchy', getDepartmentHierarchy);

module.exports = router;