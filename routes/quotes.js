const express = require('express');
const {
  getQuotes,
  getQuote,
  getRandomQuote,
  getDailyQuote,
  getTrendingQuotes,
  addReaction,
  createQuote,
  getAdminQuotes,
  updateQuote,
  deleteQuote,
  getQuoteAnalytics
} = require('../controllers/quoteController');

const { protect, admin, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Public/User routes
router.get('/', optionalAuth, getQuotes);
router.get('/random', optionalAuth, getRandomQuote);
router.get('/daily', optionalAuth, getDailyQuote);
router.get('/trending', optionalAuth, getTrendingQuotes);
router.get('/:id', optionalAuth, getQuote);

// Protected user routes
router.post('/:id/reactions', protect, addReaction);

// Admin routes (CRUD operations)
router.post('/', protect, admin, createQuote); // POST /api/quotes
router.put('/:id', protect, admin, updateQuote); // PUT /api/quotes/:id
router.delete('/:id', protect, admin, deleteQuote); // DELETE /api/quotes/:id

// Additional admin routes
router.get('/admin/list', protect, admin, getAdminQuotes);
router.get('/admin/:id/analytics', protect, admin, getQuoteAnalytics);

module.exports = router;