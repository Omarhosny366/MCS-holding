const Booking = require('../models/Booking');
const MeetingRoom = require('../models/MeetingRoom');
const BookingSlot = require('../models/BookingSlot');
const User = require('../models/User');
const emailService = require('../services/emailService');
const bookingSlotService = require('../services/bookingSlotService');
const notificationService = require('../services/notificationService');
const asyncHandler = require('express-async-handler');

// @desc    Search users for booking invitations
// @route   GET /api/bookings/search-invitees
// @access  Private
const searchInvitees = asyncHandler(async (req, res) => {
  const { q, department, limit = 10 } = req.query;

  // Validate search query
  if (!q || q.trim().length < 2) {
    return res.status(400).json({
      success: false,
      message: 'Search query must be at least 2 characters long'
    });
  }

  try {
    // Search users for invitation
    const users = await User.searchUsers(q.trim(), {
      limit: parseInt(limit),
      department: department || null,
      excludeIds: [req.user?.id], // Exclude current user if available
      includeInactive: false
    });

    // Format response for booking invitation context
    const invitees = users.map(user => ({
      id: user._id,
      name: user.name,
      email: user.email,
      department: user.department,
      position: user.profile?.position || '',
      phone: user.phone
    }));

    res.status(200).json({
      success: true,
      data: {
        invitees,
        count: invitees.length,
        query: q.trim(),
        filters: { department: department || null }
      }
    });

  } catch (error) {
    console.error('Search invitees error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to search users for invitation'
    });
  }
});

// @desc    Get suggested attendees by department
// @route   GET /api/bookings/suggested-attendees/:department
// @access  Private  
const getSuggestedAttendees = asyncHandler(async (req, res) => {
  const { department } = req.params;
  const { limit = 20 } = req.query;

  try {
    const users = await User.getUsersByDepartment(department, {
      limit: parseInt(limit)
    });

    const attendees = users.map(user => ({
      id: user._id,
      name: user.name,
      email: user.email,
      department: user.department,
      position: user.profile?.position || '',
      phone: user.phone
    }));

    res.status(200).json({
      success: true,
      data: {
        attendees,
        count: attendees.length,
        department
      }
    });

  } catch (error) {
    console.error('Get suggested attendees error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get suggested attendees'
    });
  }
});

// @desc    Create a new booking
// @route   POST /api/bookings
// @access  Public (for now, can be made private later)
const createBooking = asyncHandler(async (req, res) => {
  try {
    // Handle both payload formats: new format with nested structure and old format with flat structure
    let {
      roomId,
      startTime,
      endTime,
      title,
      description,
      organizerName,
      organizerEmail,
      organizerPhone,
      organizerDepartment,
      attendees = [],
      expectedAttendeeCount,
      // New format fields
      date,
      timeSlot,
      bookingDetails
    } = req.body;

    // Handle new format payload structure
    if (bookingDetails && timeSlot && date) {
      // Extract from nested structure
      title = bookingDetails.title;
      description = bookingDetails.description || '';
      organizerName = bookingDetails.organizer?.name;
      organizerEmail = bookingDetails.organizer?.email;
      organizerPhone = bookingDetails.organizer?.phone || '';
      organizerDepartment = bookingDetails.organizer?.department || '';
      attendees = bookingDetails.attendees || [];
      expectedAttendeeCount = bookingDetails.expectedAttendeeCount || 1;

      // Convert date + timeSlot to full datetime objects (handling timezone properly)
      const [hours, minutes] = timeSlot.startTime.split(':');
      const dateStr = date; // e.g., "2025-08-26"
      
      // Create the full datetime string in ISO format
      const startTimeStr = `${dateStr}T${hours.padStart(2, '0')}:${minutes.padStart(2, '0')}:00`;
      startTime = new Date(startTimeStr);
      
      // Calculate end time
      const durationMinutes = parseInt(timeSlot.duration || 60);
      endTime = new Date(startTime.getTime() + (durationMinutes * 60 * 1000));
      
      console.log('📅 Date conversion:', {
        originalDate: date,
        originalTimeSlot: timeSlot,
        startTimeStr,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        now: new Date().toISOString()
      });
    }

    // Validation for both formats
    if (!roomId || !startTime || !endTime || !title || !organizerName || !organizerEmail) {
      return res.status(400).json({
        success: false,
        message: 'All required fields must be provided',
        missingFields: {
          roomId: !roomId,
          startTime: !startTime,
          endTime: !endTime,
          title: !title,
          organizerName: !organizerName,
          organizerEmail: !organizerEmail
        }
      });
    }

    // Set default expectedAttendeeCount if not provided
    if (!expectedAttendeeCount) {
      expectedAttendeeCount = 1;
    }

    // Handle room ID mapping for frontend convenience
    let actualRoomId = roomId;
    if (typeof roomId === 'string' && roomId.startsWith('room')) {
      // Map room1, room2, room3 to actual room IDs
      const rooms = await MeetingRoom.find({ status: 'active' }).sort({ priority: -1, capacity: 1 });
      const roomIndex = parseInt(roomId.replace('room', '')) - 1;
      
      if (roomIndex >= 0 && roomIndex < rooms.length) {
        actualRoomId = rooms[roomIndex]._id;
        console.log(`Mapped ${roomId} to actual room ID: ${actualRoomId}`);
      }
    }

    // Check if room exists
    const room = await MeetingRoom.findById(actualRoomId);
    if (!room || !room.availability.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Meeting room not found or not available',
        debugInfo: {
          originalRoomId: roomId,
          actualRoomId,
          roomFound: !!room,
          roomActive: room?.availability?.isActive
        }
      });
    }

    // Check room capacity
    if (expectedAttendeeCount > room.capacity) {
      return res.status(400).json({
        success: false,
        message: `Room capacity (${room.capacity}) exceeded. Expected attendees: ${expectedAttendeeCount}`
      });
    }

    // Convert times to Date objects
    const bookingStartTime = new Date(startTime);
    const bookingEndTime = new Date(endTime);
    const duration = Math.ceil((bookingEndTime - bookingStartTime) / (1000 * 60)); // in minutes

    // Basic time validation
    if (bookingStartTime >= bookingEndTime) {
      return res.status(400).json({
        success: false,
        message: 'End time must be after start time'
      });
    }

    // Smart past booking validation - check date first, then time
    const now = new Date();
    const bookingDate = new Date(bookingStartTime).setHours(0, 0, 0, 0);
    const todayDate = new Date(now).setHours(0, 0, 0, 0);
    
    console.log('⏰ Time validation:', {
      bookingStartTime: bookingStartTime.toISOString(),
      now: now.toISOString(),
      bookingDate: new Date(bookingDate).toISOString(),
      todayDate: new Date(todayDate).toISOString(),
      isBookingDateFuture: bookingDate > todayDate,
      isBookingToday: bookingDate === todayDate,
      isTimeInPast: bookingStartTime < now
    });

    if (bookingDate < todayDate) {
      // Booking date is in the past
      return res.status(400).json({
        success: false,
        message: 'Cannot book for past dates'
      });
    }
    
    if (bookingDate === todayDate && bookingStartTime < new Date(now.getTime() + 15 * 60 * 1000)) {
      // Same day booking but time is in the past or too close (less than 15 minutes from now)
      const minBookingTime = new Date(now.getTime() + 15 * 60 * 1000);
      return res.status(400).json({
        success: false,
        message: `Cannot book in the past or too close to current time. Minimum booking time today: ${minBookingTime.toLocaleTimeString()}`
      });
    }
    
    // If booking date is in the future, allow any time

    // Check for conflicts
    const conflictingBooking = await Booking.findOne({
      room: actualRoomId,
      status: { $in: ['confirmed', 'pending'] },
      $or: [
        { 
          'timeSlot.startTime': { $lt: bookingEndTime }, 
          'timeSlot.endTime': { $gt: bookingStartTime } 
        }
      ]
    });

    if (conflictingBooking) {
      return res.status(409).json({
        success: false,
        message: 'Room is already booked for the requested time slot'
      });
    }

    // Simple unique booking number for testing
    const bookingNumber = `MR-${Date.now()}-${Math.random().toString(36).substr(2, 5).toUpperCase()}`;

    console.log('Creating booking with number:', bookingNumber);
    console.log('Room ID:', roomId);
    console.log('Room object:', room);

    // Create booking
    const booking = new Booking({
      room: actualRoomId,
      bookedBy: req.user?._id || null, // Optional user authentication
      bookingDetails: {
        title,
        description: description || '',
        organizer: {
          name: organizerName,
          email: organizerEmail,
          phone: organizerPhone || '',
          department: organizerDepartment || ''
        },
        attendees: attendees.map(attendee => ({
          name: attendee.name,
          email: attendee.email,
          isExternal: attendee.isExternal || false,
          status: 'invited'
        })),
        expectedAttendeeCount
      },
      timeSlot: {
        startTime: bookingStartTime,
        endTime: bookingEndTime,
        duration,
        isRecurring: false
      },
      metadata: {
        bookingNumber: bookingNumber,
        source: 'web'
      },
      status: 'confirmed' // Auto-confirm for now
    });

    console.log('Booking object created, metadata:', booking.metadata);

    await booking.save();

    // Populate room and user information
    await booking.populate([
      { path: 'room', select: 'name location capacity amenities' },
      { path: 'bookedBy', select: 'name email' }
    ]);

    // Update booking slots to mark overlapping slots as unavailable
    try {
      await bookingSlotService.updateSlotsOnBooking(booking);
      console.log('✅ Booking slots updated successfully');
    } catch (slotError) {
      console.error('❌ Failed to update booking slots:', slotError);
      // Don't fail the booking if slot update fails
    }

    // Send confirmation emails
    try {
      await emailService.sendBookingConfirmation(booking);
      console.log('✅ Booking confirmation emails sent');
    } catch (emailError) {
      console.error('❌ Failed to send confirmation emails:', emailError);
      // Don't fail the booking if email fails
    }

    // Create booking notifications
    try {
      await notificationService.createBookingNotification(booking, 'created');
      console.log('✅ Booking notifications created');
    } catch (notificationError) {
      console.error('❌ Failed to create booking notifications:', notificationError);
      // Don't fail the booking if notification fails
    }

    // Update room analytics (if method exists)
    if (room.updateBookingStats && typeof room.updateBookingStats === 'function') {
      await room.updateBookingStats();
    }

    res.status(201).json({
      success: true,
      message: 'Booking created successfully',
      data: {
        booking: {
          id: booking._id,
          title: booking.bookingDetails.title,
          room: booking.room,
          organizer: booking.bookingDetails.organizer,
          timeSlot: booking.timeSlot,
          status: booking.status,
          attendeeCount: booking.bookingDetails.expectedAttendeeCount,
          createdAt: booking.createdAt
        }
      }
    });

  } catch (error) {
    console.error('Booking creation error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating booking',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Get all bookings (admin)
// @route   GET /api/bookings
// @access  Private/Admin  
const getBookings = asyncHandler(async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      status, 
      roomId, 
      startDate, 
      endDate 
    } = req.query;
    
    const skip = (page - 1) * parseInt(limit);
    
    // Build query
    const query = {};
    if (status) query.status = status;
    if (roomId) query.room = roomId;
    
    if (startDate || endDate) {
      query['timeSlot.startTime'] = {};
      if (startDate) query['timeSlot.startTime'].$gte = new Date(startDate);
      if (endDate) query['timeSlot.startTime'].$lte = new Date(endDate);
    }
    
    const bookings = await Booking.find(query)
      .populate('room', 'name location capacity')
      .populate('bookedBy', 'name email')
      .sort({ 'timeSlot.startTime': 1 })
      .skip(skip)
      .limit(parseInt(limit));
      
    const total = await Booking.countDocuments(query);
    
    res.status(200).json({
      success: true,
      count: bookings.length,
      pagination: {
        page: parseInt(page),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      },
      data: { bookings }
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching bookings'
    });
  }
});

// @desc    Get user's bookings
// @route   GET /api/bookings/my
// @access  Private
const getUserBookings = asyncHandler(async (req, res) => {
  try {
    const bookings = await Booking.find({
      $or: [
        { bookedBy: req.user._id },
        { 'bookingDetails.organizer.email': req.user.email }
      ]
    })
      .populate('room', 'name location capacity')
      .sort({ 'timeSlot.startTime': 1 });
      
    res.status(200).json({
      success: true,
      count: bookings.length,
      data: { bookings }
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching user bookings'
    });
  }
});

// @desc    Cancel booking
// @route   DELETE /api/bookings/:id
// @access  Public (with email verification)
const cancelBooking = asyncHandler(async (req, res) => {
  try {
    const { id } = req.params;
    const { reason, organizerEmail } = req.body;
    
    const booking = await Booking.findById(id)
      .populate('room', 'name location')
      .populate('bookedBy', 'name email');
      
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }
    
    // Verify organizer email for security
    if (organizerEmail && booking.bookingDetails.organizer.email !== organizerEmail) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to cancel this booking'
      });
    }
    
    // Check if booking can be cancelled (not in the past)
    if (booking.timeSlot.startTime < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel past bookings'
      });
    }
    
    booking.status = 'cancelled';
    booking.cancellationReason = reason || 'Cancelled by organizer';
    booking.cancelledAt = new Date();
    
    await booking.save();
    
    // Release booking slots back to available status
    try {
      await bookingSlotService.releaseSlotsOnCancellation(booking);
      console.log('✅ Booking slots released successfully');
    } catch (slotError) {
      console.error('❌ Failed to release booking slots:', slotError);
    }
    
    // Send cancellation emails
    try {
      await emailService.sendBookingCancellation(booking);
      console.log('✅ Booking cancellation emails sent');
    } catch (emailError) {
      console.error('❌ Failed to send cancellation emails:', emailError);
    }
    
    res.status(200).json({
      success: true,
      message: 'Booking cancelled successfully',
      data: { booking }
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error cancelling booking'
    });
  }
});

// @desc    Get booking details
// @route   GET /api/bookings/:id
// @access  Public
const getBooking = asyncHandler(async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('room', 'name location capacity amenities')
      .populate('bookedBy', 'name email');
      
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }
    
    res.status(200).json({
      success: true,
      data: { booking }
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching booking'
    });
  }
});

// @desc    Get meeting rooms
// @route   GET /api/bookings/rooms
// @access  Public
const getMeetingRooms = asyncHandler(async (req, res) => {
  try {
    const rooms = await MeetingRoom.find({ 
      status: 'active',
      'availability.isActive': true 
    })
      .select('name description capacity location amenities equipment images availability')
      .sort({ priority: -1, capacity: 1 });
      
    res.status(200).json({
      success: true,
      count: rooms.length,
      data: { rooms }
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching meeting rooms'
    });
  }
});

// @desc    Update booking (admin)
// @route   PUT /api/bookings/:id
// @access  Private/Admin
const updateBooking = asyncHandler(async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    const booking = await Booking.findById(id);
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    // Handle status updates
    if (updates.status && updates.status !== booking.status) {
      if (updates.status === 'cancelled' && booking.status !== 'cancelled') {
        // Release slots when cancelling
        await bookingSlotService.releaseSlotsOnCancellation(booking);
      } else if (booking.status === 'cancelled' && updates.status !== 'cancelled') {
        // Reserve slots when reactivating
        await bookingSlotService.updateSlotsOnBooking(booking);
      }
    }
    
    // Update booking fields
    Object.keys(updates).forEach(key => {
      if (key !== '_id' && key !== 'createdAt') {
        booking[key] = updates[key];
      }
    });
    
    await booking.save();
    
    await booking.populate([
      { path: 'room', select: 'name location capacity amenities' },
      { path: 'bookedBy', select: 'name email' }
    ]);
    
    res.status(200).json({
      success: true,
      message: 'Booking updated successfully',
      data: { booking }
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating booking'
    });
  }
});

// @desc    Force delete booking (admin)
// @route   DELETE /api/bookings/:id/admin
// @access  Private/Admin
const adminDeleteBooking = asyncHandler(async (req, res) => {
  try {
    const { id } = req.params;
    const { reason = 'Deleted by admin' } = req.body;
    
    const booking = await Booking.findById(id)
      .populate('room', 'name location')
      .populate('bookedBy', 'name email');
      
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }
    
    // Release booking slots if booking is not already cancelled
    if (booking.status !== 'cancelled') {
      try {
        await bookingSlotService.releaseSlotsOnCancellation(booking);
        console.log('✅ Booking slots released on admin deletion');
      } catch (slotError) {
        console.error('❌ Failed to release booking slots:', slotError);
      }
    }
    
    // Mark as cancelled first (for email purposes)
    booking.status = 'cancelled';
    booking.cancellationReason = reason;
    booking.cancelledAt = new Date();
    await booking.save();
    
    // Send cancellation emails
    try {
      await emailService.sendBookingCancellation(booking);
      console.log('✅ Admin deletion emails sent');
    } catch (emailError) {
      console.error('❌ Failed to send deletion emails:', emailError);
    }
    
    // Actually delete the booking record
    await Booking.findByIdAndDelete(id);
    
    res.status(200).json({
      success: true,
      message: 'Booking deleted successfully',
      data: { deletedBooking: booking }
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting booking'
    });
  }
});

// @desc    Get booking statistics for admin dashboard
// @route   GET /api/bookings/admin/stats
// @access  Private/Admin
const getBookingStats = asyncHandler(async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate) : new Date();

    const [totalBookings, confirmedBookings, cancelledBookings, pendingBookings] = await Promise.all([
      Booking.countDocuments({ 
        createdAt: { $gte: start, $lte: end }
      }),
      Booking.countDocuments({ 
        status: 'confirmed',
        createdAt: { $gte: start, $lte: end }
      }),
      Booking.countDocuments({ 
        status: 'cancelled',
        createdAt: { $gte: start, $lte: end }
      }),
      Booking.countDocuments({ 
        status: 'pending',
        createdAt: { $gte: start, $lte: end }
      })
    ]);

    // Get room utilization stats
    const rooms = await MeetingRoom.find({ status: 'active' });
    const roomStats = await Promise.all(
      rooms.map(async (room) => {
        const roomBookings = await Booking.countDocuments({
          room: room._id,
          status: { $in: ['confirmed', 'completed'] },
          'timeSlot.startTime': { $gte: start, $lte: end }
        });
        
        return {
          roomId: room._id,
          roomName: room.name,
          bookingCount: roomBookings
        };
      })
    );

    res.status(200).json({
      success: true,
      data: {
        overview: {
          totalBookings,
          confirmedBookings,
          cancelledBookings,
          pendingBookings
        },
        roomStats,
        dateRange: { start, end }
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching booking statistics'
    });
  }
});

module.exports = {
  createBooking,
  getBookings,
  getUserBookings,
  cancelBooking,
  getBooking,
  getMeetingRooms,
  updateBooking,
  adminDeleteBooking,
  getBookingStats,
  // User search for invitations
  searchInvitees,
  getSuggestedAttendees
};