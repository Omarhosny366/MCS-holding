const express = require('express');
const BookingSlot = require('../models/BookingSlot');
const MeetingRoom = require('../models/MeetingRoom');
const { protect, admin } = require('../middleware/auth');
const bookingSlotScheduler = require('../services/bookingSlotScheduler');

const router = express.Router();

// @desc    Get available booking slots for a specific date and room
// @route   GET /api/booking-slots/available
// @access  Public
router.get('/available', async (req, res) => {
  try {
    const { date, roomId, limit = 50 } = req.query;

    if (!date) {
      return res.status(400).json({
        success: false,
        message: 'Date parameter is required'
      });
    }

    // Direct query instead of static method to fix the undefined error
    const targetDate = new Date(date);
    targetDate.setHours(0, 0, 0, 0);
    
    const query = {
      date: targetDate,
      status: 'available',
      startTime: { $gt: new Date() } // only future slots
    };
    
    if (roomId) {
      query.room = roomId;
    }
    
    const slots = await BookingSlot.find(query)
      .populate('room', 'name location capacity')
      .sort({ startTime: 1 })
      .limit(parseInt(limit) || 100);

    res.status(200).json({
      success: true,
      message: 'Available booking slots retrieved successfully',
      data: {
        date: new Date(date).toDateString(),
        roomId: roomId || 'all rooms',
        count: slots.length,
        slots
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error retrieving available booking slots',
      error: error.message
    });
  }
});

// @desc    Get all booking slots for a specific date
// @route   GET /api/booking-slots/date/:date
// @access  Private
router.get('/date/:date', protect, async (req, res) => {
  try {
    const { date } = req.params;
    const { roomId, status } = req.query;

    const query = {
      date: new Date(date).setHours(0, 0, 0, 0)
    };

    if (roomId) query.room = roomId;
    if (status) query.status = status;

    const slots = await BookingSlot.find(query)
      .populate('room', 'name location capacity')
      .populate('booking', 'bookingDetails.title bookedBy')
      .sort({ startTime: 1 });

    res.status(200).json({
      success: true,
      message: 'Booking slots retrieved successfully',
      data: {
        date: new Date(date).toDateString(),
        count: slots.length,
        slots
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error retrieving booking slots',
      error: error.message
    });
  }
});

// @desc    Generate booking slots for specific date(s)
// @route   POST /api/booking-slots/generate
// @access  Private/Admin
router.post('/generate', protect, admin, async (req, res) => {
  try {
    const { date, endDate, roomIds } = req.body;

    if (!date) {
      return res.status(400).json({
        success: false,
        message: 'Date is required'
      });
    }

    let result;

    if (endDate) {
      // Generate for date range
      result = await BookingSlot.generateSlotsForDateRange(new Date(date), new Date(endDate), roomIds);
    } else {
      // Generate for single date
      result = await BookingSlot.generateDailySlotsForDate(new Date(date), roomIds);
    }

    res.status(200).json({
      success: true,
      message: endDate 
        ? `Booking slots generated for date range` 
        : `Booking slots generated for ${new Date(date).toDateString()}`,
      data: result
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error generating booking slots',
      error: error.message
    });
  }
});

// @desc    Book a specific slot
// @route   POST /api/booking-slots/:slotId/book
// @access  Private
router.post('/:slotId/book', protect, async (req, res) => {
  try {
    const { slotId } = req.params;
    const { bookingId } = req.body;

    if (!bookingId) {
      return res.status(400).json({
        success: false,
        message: 'Booking ID is required'
      });
    }

    const updatedSlot = await BookingSlot.bookSlot(slotId, bookingId);

    res.status(200).json({
      success: true,
      message: 'Booking slot reserved successfully',
      data: {
        slot: updatedSlot
      }
    });

  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
});

// @desc    Release a booked slot
// @route   POST /api/booking-slots/:slotId/release
// @access  Private/Admin
router.post('/:slotId/release', protect, admin, async (req, res) => {
  try {
    const { slotId } = req.params;

    const updatedSlot = await BookingSlot.releaseSlot(slotId);

    res.status(200).json({
      success: true,
      message: 'Booking slot released successfully',
      data: {
        slot: updatedSlot
      }
    });

  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
});

// @desc    Update slot status (block/unblock)
// @route   PUT /api/booking-slots/:slotId/status
// @access  Private/Admin
router.put('/:slotId/status', protect, admin, async (req, res) => {
  try {
    const { slotId } = req.params;
    const { status } = req.body;

    const validStatuses = ['available', 'blocked', 'maintenance'];
    
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Status must be one of: ${validStatuses.join(', ')}`
      });
    }

    const slot = await BookingSlot.findById(slotId);
    
    if (!slot) {
      return res.status(404).json({
        success: false,
        message: 'Booking slot not found'
      });
    }

    if (slot.status === 'booked') {
      return res.status(400).json({
        success: false,
        message: 'Cannot change status of a booked slot'
      });
    }

    slot.status = status;
    await slot.save();

    res.status(200).json({
      success: true,
      message: 'Booking slot status updated successfully',
      data: {
        slot
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating booking slot status',
      error: error.message
    });
  }
});

// @desc    Get scheduler status
// @route   GET /api/booking-slots/scheduler/status
// @access  Private/Admin
router.get('/scheduler/status', protect, admin, (req, res) => {
  try {
    const status = bookingSlotScheduler.getStatus();

    res.status(200).json({
      success: true,
      message: 'Scheduler status retrieved successfully',
      data: status
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error retrieving scheduler status',
      error: error.message
    });
  }
});

// @desc    Manually trigger slot generation
// @route   POST /api/booking-slots/scheduler/generate
// @access  Private/Admin
router.post('/scheduler/generate', protect, admin, async (req, res) => {
  try {
    const { daysAhead = 1 } = req.body;

    const result = await bookingSlotScheduler.generateSlotsManually(daysAhead);

    res.status(200).json({
      success: true,
      message: `Manual slot generation triggered for ${daysAhead} day(s)`,
      data: result
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error in manual slot generation',
      error: error.message
    });
  }
});

// @desc    Get booking slots statistics
// @route   GET /api/booking-slots/stats
// @access  Private/Admin
router.get('/stats', protect, admin, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    const dateQuery = {};
    if (startDate && endDate) {
      dateQuery.date = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    } else {
      // Default to current month
      const start = new Date();
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      
      const end = new Date();
      end.setMonth(end.getMonth() + 1);
      end.setDate(0);
      end.setHours(23, 59, 59, 999);
      
      dateQuery.date = { $gte: start, $lte: end };
    }

    const stats = await BookingSlot.aggregate([
      { $match: dateQuery },
      {
        $group: {
          _id: null,
          totalSlots: { $sum: 1 },
          availableSlots: {
            $sum: { $cond: [{ $eq: ['$status', 'available'] }, 1, 0] }
          },
          bookedSlots: {
            $sum: { $cond: [{ $eq: ['$status', 'booked'] }, 1, 0] }
          },
          blockedSlots: {
            $sum: { $cond: [{ $eq: ['$status', 'blocked'] }, 1, 0] }
          },
          maintenanceSlots: {
            $sum: { $cond: [{ $eq: ['$status', 'maintenance'] }, 1, 0] }
          }
        }
      }
    ]);

    const result = stats[0] || {
      totalSlots: 0,
      availableSlots: 0,
      bookedSlots: 0,
      blockedSlots: 0,
      maintenanceSlots: 0
    };

    // Calculate utilization rate
    result.utilizationRate = result.totalSlots > 0 
      ? ((result.bookedSlots / result.totalSlots) * 100).toFixed(2) 
      : 0;

    res.status(200).json({
      success: true,
      message: 'Booking slots statistics retrieved successfully',
      data: {
        period: {
          startDate: startDate || 'Current month start',
          endDate: endDate || 'Current month end'
        },
        statistics: result
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error retrieving booking slots statistics',
      error: error.message
    });
  }
});

module.exports = router;
