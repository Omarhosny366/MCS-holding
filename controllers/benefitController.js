const Benefit = require('../models/Benefit');
const BenefitApplication = require('../models/BenefitApplication');
const asyncHandler = require('express-async-handler');

// @desc    Get all active benefits for users
// @route   GET /api/benefits
// @access  Public
const getBenefits = asyncHandler(async (req, res) => {
  const { page = 1, limit = 12, category, search } = req.query;
  const skip = (page - 1) * parseInt(limit);
  const user = req.user;

  try {
    const options = {
      limit: parseInt(limit),
      skip,
      category: category || null,
      department: user?.profile?.department || null,
      employmentType: user?.profile?.employmentType || null
    };

    const benefits = await Benefit.getActive(options);
    
    const benefitsWithEligibility = await Promise.all(
      benefits.map(async (benefit) => {
        const benefitObj = benefit.toObject();
        
        if (user) {
          const eligibility = benefit.checkEligibility(user);
          benefitObj.eligibility = eligibility;
          
          const existingApplication = await BenefitApplication.findOne({
            benefit: benefit._id,
            applicant: user._id,
            status: { $nin: ['cancelled', 'rejected'] }
          });
          
          benefitObj.hasApplied = !!existingApplication;
          benefitObj.applicationStatus = existingApplication?.status || null;
        }
        
        return benefitObj;
      })
    );

    let filteredBenefits = benefitsWithEligibility;
    if (search) {
      const searchLower = search.toLowerCase();
      filteredBenefits = benefitsWithEligibility.filter(benefit => 
        benefit.title.toLowerCase().includes(searchLower) ||
        benefit.description.toLowerCase().includes(searchLower)
      );
    }

    const total = await Benefit.countDocuments({
      status: 'active',
      isVisible: true,
      ...(category && { category })
    });

    res.status(200).json({
      success: true,
      count: filteredBenefits.length,
      pagination: {
        page: parseInt(page),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      },
      data: { benefits: filteredBenefits }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching benefits'
    });
  }
});

// @desc    Get single benefit
// @route   GET /api/benefits/:id
// @access  Public
const getBenefit = asyncHandler(async (req, res) => {
  try {
    const benefit = await Benefit.findById(req.params.id)
      .populate('createdBy', 'name profile.department');

    if (!benefit || benefit.status !== 'active' || !benefit.isVisible) {
      return res.status(404).json({
        success: false,
        message: 'Benefit not found'
      });
    }

    await benefit.incrementView();
    const benefitObj = benefit.toObject();
    
    if (req.user) {
      const eligibility = benefit.checkEligibility(req.user);
      benefitObj.eligibility = eligibility;
      
      const existingApplication = await BenefitApplication.findOne({
        benefit: benefit._id,
        applicant: req.user._id,
        status: { $nin: ['cancelled', 'rejected'] }
      });
      
      benefitObj.hasApplied = !!existingApplication;
      benefitObj.applicationStatus = existingApplication?.status || null;
    }

    res.status(200).json({
      success: true,
      data: { benefit: benefitObj }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching benefit'
    });
  }
});

// @desc    Apply for benefit
// @route   POST /api/benefits/:id/apply
// @access  Private
const applyForBenefit = asyncHandler(async (req, res) => {
  const { reason, requestedAmount, additionalInfo, contactInfo } = req.body;

  try {
    const benefit = await Benefit.findById(req.params.id);
    
    if (!benefit || benefit.status !== 'active') {
      return res.status(404).json({
        success: false,
        message: 'Benefit not found or not active'
      });
    }

    const eligibility = benefit.checkEligibility(req.user);
    if (!eligibility.eligible) {
      return res.status(400).json({
        success: false,
        message: `Not eligible: ${eligibility.reason}`
      });
    }

    const existingApplication = await BenefitApplication.findOne({
      benefit: benefit._id,
      applicant: req.user._id,
      status: { $nin: ['cancelled', 'rejected'] }
    });

    if (existingApplication) {
      return res.status(400).json({
        success: false,
        message: 'You have already applied for this benefit'
      });
    }

    const application = await BenefitApplication.create({
      benefit: benefit._id,
      applicant: req.user._id,
      applicationData: {
        personalInfo: {
          name: contactInfo?.name || req.user.name,
          email: contactInfo?.email || req.user.email,
          phone: contactInfo?.phone || req.user.profile?.phone || '',
          department: req.user.profile?.department || '',
          position: req.user.profile?.position || '',
          startDate: req.user.createdAt
        },
        applicationDetails: {
          reason,
          requestedAmount: requestedAmount || null,
          additionalInfo: additionalInfo || ''
        }
      },
      reminderTracking: {
        reminderScheduled: true
      }
    });

    benefit.analytics.totalApplications += 1;
    await benefit.save();

    await application.populate([
      { path: 'benefit', select: 'title category' },
      { path: 'applicant', select: 'name' }
    ]);

    // Schedule reminder email for 1 week later (make it optional for now)
    if (process.env.ENABLE_REMINDERS !== 'false') {
      try {
        const reminderService = require('../services/reminderService');
        
        if (reminderService && typeof reminderService.scheduleReminderEmail === 'function') {
          const jobId = await reminderService.scheduleReminderEmail(
            application._id,
            application.applicationData.personalInfo.email,
            application.applicationData.personalInfo.name,
            benefit.title,
            new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 1 week from now
          );
          
          // Update application with job ID if we got one
          if (jobId) {
            application.reminderTracking.reminderJobId = jobId;
            await application.save();
          }
          
          console.log('Reminder scheduled successfully with job ID:', jobId);
        } else {
          console.warn('ReminderService not available or missing scheduleReminderEmail method');
        }
      } catch (reminderError) {
        console.error('Failed to schedule reminder:', reminderError);
        console.error('Reminder error details:', reminderError.stack);
        // Don't fail the entire application process if reminder scheduling fails
      }
    } else {
      console.log('Reminders disabled by environment variable');
    }

    res.status(201).json({
      success: true,
      message: 'Application submitted successfully',
      data: { application }
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
});

// @desc    Get user's applications
// @route   GET /api/benefits/applications/my
// @access  Private
const getUserApplications = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, status } = req.query;
  const skip = (page - 1) * parseInt(limit);

  try {
    const options = { limit: parseInt(limit), skip, status: status || null };
    const applications = await BenefitApplication.getUserApplications(req.user._id, options);
    
    const total = await BenefitApplication.countDocuments({ 
      applicant: req.user._id,
      ...(status && { status })
    });

    res.status(200).json({
      success: true,
      count: applications.length,
      pagination: { page: parseInt(page), total },
      data: { applications }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching applications'
    });
  }
});

// ADMIN ENDPOINTS
const createBenefit = asyncHandler(async (req, res) => {
  const benefit = await Benefit.create({ ...req.body, createdBy: req.user._id });
  await benefit.populate('createdBy', 'name profile.department');

  res.status(201).json({
    success: true,
    message: 'Benefit created successfully',
    data: { benefit }
  });
});

const getAdminBenefits = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, status, category, search } = req.query;
  const skip = (page - 1) * parseInt(limit);
  
  const query = {};
  if (status) query.status = status;
  if (category) query.category = category;
  if (search) {
    query.$or = [
      { title: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } }
    ];
  }

  const benefits = await Benefit.find(query)
    .populate('createdBy', 'name')
    .sort({ createdAt: -1 })
    .limit(parseInt(limit))
    .skip(skip);

  const total = await Benefit.countDocuments(query);

  res.status(200).json({
    success: true,
    count: benefits.length,
    pagination: { page: parseInt(page), total },
    data: { benefits }
  });
});

const updateBenefit = asyncHandler(async (req, res) => {
  const benefit = await Benefit.findByIdAndUpdate(req.params.id, req.body, { 
    new: true, runValidators: true 
  }).populate('createdBy', 'name');

  if (!benefit) {
    return res.status(404).json({
      success: false,
      message: 'Benefit not found'
    });
  }

  res.status(200).json({
    success: true,
    data: { benefit }
  });
});

const deleteBenefit = asyncHandler(async (req, res) => {
  const benefit = await Benefit.findByIdAndDelete(req.params.id);
  
  if (!benefit) {
    return res.status(404).json({
      success: false,
      message: 'Benefit not found'
    });
  }

  res.status(200).json({
    success: true,
    message: 'Benefit deleted successfully'
  });
});

module.exports = {
  getBenefits,
  getBenefit,
  applyForBenefit,
  getUserApplications,
  createBenefit,
  getAdminBenefits,
  updateBenefit,
  deleteBenefit
};
