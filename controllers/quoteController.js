const Quote = require('../models/Quote');
const asyncHandler = require('express-async-handler');

// @desc    Get active quotes for users
// @route   GET /api/quotes
// @access  Public
const getQuotes = asyncHandler(async (req, res) => {
  const { 
    page = 1, 
    limit = 10, 
    category, 
    sortBy = 'recent'
  } = req.query;
  
  const skip = (page - 1) * parseInt(limit);
  const userId = req.user ? req.user.id : null;

  try {
    const options = {
      limit: parseInt(limit),
      skip,
      category: category || null,
      sortBy,
      userId
    };

    const quotes = await Quote.getActive(options);

    const total = await Quote.countDocuments({ 
      status: 'active',
      ...(category && { category })
    });

    res.status(200).json({
      success: true,
      count: quotes.length,
      pagination: {
        page: parseInt(page),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      },
      data: { quotes }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching quotes'
    });
  }
});

// @desc    Get single quote
// @route   GET /api/quotes/:id
// @access  Public
const getQuote = asyncHandler(async (req, res) => {
  try {
    const quote = await Quote.findById(req.params.id)
      .populate('createdBy', 'name profile.department')
      .populate('reactions.user', 'name profile.avatar');

    if (!quote || quote.status !== 'active') {
      return res.status(404).json({
        success: false,
        message: 'Quote not found'
      });
    }

    // Increment view count
    await quote.incrementView(true);

    const quoteObj = quote.toObject();
    
    // Add user-specific data if authenticated
    if (req.user) {
      const userReaction = quote.reactions.find(r => r.user.equals(req.user.id));
      quoteObj.userReaction = userReaction || null;
    }

    res.status(200).json({
      success: true,
      data: { quote: quoteObj }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching quote'
    });
  }
});

// @desc    Get random quote
// @route   GET /api/quotes/random
// @access  Public
const getRandomQuote = asyncHandler(async (req, res) => {
  const { category } = req.query;

  try {
    const quotes = await Quote.getRandomQuote(category);
    
    if (!quotes || quotes.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No quotes available'
      });
    }

    const quote = quotes[0];
    
    // Increment view count
    await Quote.findByIdAndUpdate(quote._id, {
      $inc: { 'analytics.views': 1, 'analytics.uniqueViews': 1 }
    });

    res.status(200).json({
      success: true,
      data: { quote }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching random quote'
    });
  }
});

// @desc    Get daily quote
// @route   GET /api/quotes/daily
// @access  Public
const getDailyQuote = asyncHandler(async (req, res) => {
  try {
    const quote = await Quote.getDailyQuote();
    
    if (!quote) {
      // If no daily quote scheduled, get a random one
      const randomQuotes = await Quote.getRandomQuote();
      if (randomQuotes && randomQuotes.length > 0) {
        return res.status(200).json({
          success: true,
          data: { quote: randomQuotes[0], isRandom: true }
        });
      }
      
      return res.status(404).json({
        success: false,
        message: 'No daily quote available'
      });
    }

    // Increment view count
    await quote.incrementView(true);

    res.status(200).json({
      success: true,
      data: { quote, isRandom: false }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching daily quote'
    });
  }
});

// @desc    Get trending quotes
// @route   GET /api/quotes/trending
// @access  Public
const getTrendingQuotes = asyncHandler(async (req, res) => {
  const { limit = 10 } = req.query;

  try {
    const quotes = await Quote.getTrending(parseInt(limit));

    res.status(200).json({
      success: true,
      count: quotes.length,
      data: { quotes }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching trending quotes'
    });
  }
});

// @desc    Add reaction to quote
// @route   POST /api/quotes/:id/reactions
// @access  Private
const addReaction = asyncHandler(async (req, res) => {
  const { type } = req.body;
  
  if (!['heart', 'like', 'star', 'clap', 'thumbs_up', 'fire'].includes(type)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid reaction type'
    });
  }

  try {
    const quote = await Quote.findById(req.params.id);
    
    if (!quote || quote.status !== 'active') {
      return res.status(404).json({
        success: false,
        message: 'Quote not found'
      });
    }

    await quote.toggleReaction(req.user.id, type);
    
    res.status(200).json({
      success: true,
      message: 'Reaction updated successfully',
      data: {
        reactionCounts: quote.reactionCounts,
        totalReactions: quote.totalReactions
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating reaction'
    });
  }
});

// ADMIN ENDPOINTS

// @desc    Create new quote
// @route   POST /api/admin/quotes
// @access  Private/Admin
const createQuote = asyncHandler(async (req, res) => {
  const { text, author, category, source, tags, isDaily, scheduledFor } = req.body;

  // Enhanced logging for debugging
  console.log('📝 Creating quote - Request body:', req.body);
  console.log('👤 User creating quote:', req.user ? req.user.id : 'No user');

  // Validation
  if (!text || text.trim().length < 10) {
    return res.status(400).json({
      success: false,
      message: 'Quote text is required and must be at least 10 characters'
    });
  }

  if (!author || author.trim().length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Author is required'
    });
  }

  try {
    const quoteData = {
      text: text.trim(),
      author: author.trim(),
      category: category || 'motivational',
      source: source || null,
      tags: tags || [],
      isDaily: isDaily || false,
      scheduledFor: scheduledFor ? new Date(scheduledFor) : null,
      createdBy: req.user.id,
      status: 'active'
    };

    console.log('📦 Quote data to create:', quoteData);

    const quote = await Quote.create(quoteData);
    console.log('✅ Quote created successfully:', quote._id);

    await quote.populate('createdBy', 'name profile.department');

    res.status(201).json({
      success: true,
      message: 'Quote created successfully',
      data: { quote }
    });
  } catch (error) {
    console.error('❌ Error creating quote:', error);
    console.error('❌ Error details:', error.message);
    
    // Check if it's a validation error
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        message: 'Validation Error',
        errors: messages
      });
    }

    res.status(400).json({
      success: false,
      message: error.message || 'Failed to create quote'
    });
  }
});

// @desc    Get all quotes (admin)
// @route   GET /api/admin/quotes
// @access  Private/Admin
const getAdminQuotes = asyncHandler(async (req, res) => {
  const { 
    page = 1, 
    limit = 20, 
    status, 
    category, 
    search,
    sortBy = 'recent'
  } = req.query;
  
  const skip = (page - 1) * parseInt(limit);
  
  const query = {};
  if (status) query.status = status;
  if (category) query.category = category;
  if (search) {
    query.$or = [
      { text: { $regex: search, $options: 'i' } },
      { author: { $regex: search, $options: 'i' } }
    ];
  }

  try {
    let sortOptions = { createdAt: -1 };
    
    if (sortBy === 'popular') {
      // Use aggregation for popularity sorting
      const pipeline = [
        { $match: query },
        { $addFields: { 
          reactionCount: { $size: '$reactions' },
          popularityScore: {
            $add: [
              { $multiply: [{ $size: '$reactions' }, 5] },
              { $multiply: ['$analytics.views', 0.1] }
            ]
          }
        }},
        { $sort: { popularityScore: -1, createdAt: -1 } },
        { $skip: skip },
        { $limit: parseInt(limit) },
        { $lookup: {
          from: 'users',
          localField: 'createdBy',
          foreignField: '_id',
          as: 'createdBy',
          pipeline: [{ $project: { name: 1, 'profile.department': 1 } }]
        }},
        { $unwind: { path: '$createdBy', preserveNullAndEmptyArrays: true } }
      ];
      
      const quotes = await Quote.aggregate(pipeline);
      const total = await Quote.countDocuments(query);
      
      return res.status(200).json({
        success: true,
        count: quotes.length,
        pagination: { page: parseInt(page), total },
        data: { quotes }
      });
    }

    const quotes = await Quote.find(query)
      .populate('createdBy', 'name profile.department')
      .sort(sortOptions)
      .limit(parseInt(limit))
      .skip(skip);

    const total = await Quote.countDocuments(query);

    res.status(200).json({
      success: true,
      count: quotes.length,
      pagination: { page: parseInt(page), total },
      data: { quotes }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching quotes'
    });
  }
});

// @desc    Update quote
// @route   PUT /api/admin/quotes/:id
// @access  Private/Admin
const updateQuote = asyncHandler(async (req, res) => {
  try {
    const quote = await Quote.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('createdBy', 'name profile.department');

    if (!quote) {
      return res.status(404).json({
        success: false,
        message: 'Quote not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Quote updated successfully',
      data: { quote }
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
});

// @desc    Delete quote
// @route   DELETE /api/admin/quotes/:id
// @access  Private/Admin
const deleteQuote = asyncHandler(async (req, res) => {
  try {
    const quote = await Quote.findById(req.params.id);
    
    if (!quote) {
      return res.status(404).json({
        success: false,
        message: 'Quote not found'
      });
    }

    await Quote.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Quote deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting quote'
    });
  }
});

// @desc    Get quote analytics
// @route   GET /api/admin/quotes/:id/analytics
// @access  Private/Admin
const getQuoteAnalytics = asyncHandler(async (req, res) => {
  try {
    const quote = await Quote.findById(req.params.id)
      .populate('reactions.user', 'name profile.department');
    
    if (!quote) {
      return res.status(404).json({
        success: false,
        message: 'Quote not found'
      });
    }

    const analytics = {
      basic: quote.analytics,
      engagement: {
        totalReactions: quote.totalReactions,
        reactionCounts: quote.reactionCounts,
        popularityScore: quote.popularityScore,
        trendingScore: quote.trendingScore
      },
      reactions: quote.reactions.slice(-20).reverse() // Recent reactions
    };

    res.status(200).json({
      success: true,
      data: { analytics }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching analytics'
    });
  }
});

module.exports = {
  // Public/User endpoints
  getQuotes,
  getQuote,
  getRandomQuote,
  getDailyQuote,
  getTrendingQuotes,
  addReaction,
  
  // Admin endpoints
  createQuote,
  getAdminQuotes,
  updateQuote,
  deleteQuote,
  getQuoteAnalytics
};