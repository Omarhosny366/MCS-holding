const express = require('express');
const {
  getBenefits,
  getBenefit,
  applyForBenefit,
  getUserApplications,
  createBenefit,
  getAdminBenefits,
  updateBenefit,
  deleteBenefit
} = require('../controllers/benefitController');

const { protect, admin, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Public/User routes
router.get('/', optionalAuth, getBenefits);
router.get('/applications/my', protect, getUserApplications);
router.get('/:id', optionalAuth, getBenefit);

// Protected user routes
router.post('/:id/apply', protect, applyForBenefit);

// Admin routes
router.post('/admin', protect, admin, createBenefit);
router.get('/admin/list', protect, admin, getAdminBenefits);
router.put('/admin/:id', protect, admin, updateBenefit);
router.delete('/admin/:id', protect, admin, deleteBenefit);

module.exports = router;