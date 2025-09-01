const Booking = require('../models/Booking');
const MeetingRoom = require('../models/MeetingRoom');
const BookingSlot = require('../models/BookingSlot');
const User = require('../models/User');
const emailService = require('../services/emailService');
const bookingSlotService = require('../services/bookingSlotService');
const notificationService = require('../services/notificationService');
const roomAvailabilityService = require('../services/roomAvailabilityService');
const asyncHandler = require('express-async-handler');

// @desc    Search users for booking invitations
// @route   GET /api/bookings/search-invitees
// @access  Private
const searchInvitees = asyncHandler(async (req, res) => {
  console.log('🔍 Search invitees called with query:', req.query);
  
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
    const excludeIds = req.user?.id ? [req.user.id] : []; // Handle case where user might not exist
    console.log('🔍 Searching with excludeIds:', excludeIds);
    
    const users = await User.searchUsers(q.trim(), {
      limit: parseInt(limit),
      department: department || null,
      excludeIds: excludeIds,
      includeInactive: false
    });

    console.log('🔍 Found users:', users.length);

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
    console.error('❌ Search invitees error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to search users for invitation',
      error: error.message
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
    // Handle multiple payload formats: frontend format, nested format, and old format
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
      // New frontend format fields
      organizerUserId,
      start,
      durationMinutes,
      inviteeUserIds = [],
      // New format fields
      date,
      timeSlot,
      bookingDetails
    } = req.body;



    // Handle frontend format (organizerUserId, start, durationMinutes)
    if (organizerUserId && start && durationMinutes && !bookingDetails) {
      // Get user details from organizerUserId
      const organizer = await User.findById(organizerUserId);
      if (!organizer) {
        return res.status(400).json({
          success: false,
          message: 'Organizer user not found',
          debug: { organizerUserId }
        });
      }
      
      // Map frontend fields to backend format
      organizerName = organizer.name;
      organizerEmail = organizer.email;
      organizerPhone = organizer.phone || '';
      organizerDepartment = organizer.department || '';
      
      // Keep the frontend format for new Booking model
      startTime = new Date(start);
      endTime = new Date(startTime.getTime() + (parseInt(durationMinutes) * 60 * 1000));
      
      // Convert inviteeUserIds to attendees format if provided
      if (inviteeUserIds && inviteeUserIds.length > 0) {
        const inviteeUsers = await User.find({ _id: { $in: inviteeUserIds } });
        attendees = inviteeUsers.map(user => ({
          email: user.email,
          name: user.name,
          phone: user.phone,
          department: user.department
        }));
      }
      
      expectedAttendeeCount = attendees.length + 1; // +1 for organizer
    }
    // Handle new format payload structure
    else if (bookingDetails && timeSlot && date) {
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
    
    // ✅ CRITICAL: Check for booking conflicts BEFORE creating booking
    console.log('🔍 Checking for booking conflicts...');
    console.log('🔍 Conflict check parameters:', {
      roomId: actualRoomId,
      startTime: bookingStartTime.toISOString(),
      endTime: bookingEndTime.toISOString()
    });
    
    const existingConflicts = await Booking.findConflicts(
      actualRoomId, 
      bookingStartTime, 
      bookingEndTime
    );
    
    if (existingConflicts.length > 0) {
      console.log('❌ BOOKING CONFLICT DETECTED:', existingConflicts.length, 'existing bookings');
      console.log('📋 Conflicting bookings:', existingConflicts.map(b => ({
        id: b._id,
        title: b.title,
        start: b.start,
        end: b.end,
        organizer: b.organizerUserId
      })));
      
      return res.status(409).json({
        success: false,
        message: 'Room is already booked for this time slot',
        code: 'TIME_CONFLICT',
        conflictingBookings: existingConflicts.map(booking => ({
          id: booking._id,
          title: booking.title,
          start: booking.start,
          end: booking.end,
          organizerUserId: booking.organizerUserId
        }))
      });
    }
    
    console.log('✅ No conflicts found, proceeding with booking creation');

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

    // ✅ Use database transaction for atomic booking creation
    const session = await mongoose.startSession();
    let booking;
    
    try {
      await session.withTransaction(async () => {
        // Double-check for conflicts within transaction (prevents race conditions)
        const conflictsInTransaction = await Booking.findConflicts(
          actualRoomId, 
          bookingStartTime, 
          bookingEndTime
        ).session(session);
        
        if (conflictsInTransaction.length > 0) {
          throw new Error('BOOKING_CONFLICT');
        }
        
        // Create booking using NEW Booking model format
        booking = new Booking({
          roomId: actualRoomId,
          title: title,
          organizerUserId: organizerUserId || req.user?._id,
          inviteeUserIds: inviteeUserIds || [],
          start: bookingStartTime,
          end: bookingEndTime,
          durationMinutes: parseInt(duration),
          status: 'confirmed' // Auto-confirm for now
        });
        
        await booking.save({ session });
        console.log('✅ Booking created in transaction:', booking._id);
      });
      
    } catch (transactionError) {
      if (transactionError.message === 'BOOKING_CONFLICT') {
        return res.status(409).json({
          success: false,
          message: 'Room is already booked for this time slot (race condition prevented)',
          code: 'TIME_CONFLICT'
        });
      }
      throw transactionError;
    } finally {
      await session.endSession();
    }

    // Populate room information
    await booking.populate([
      { path: 'roomId', select: 'name location capacity amenities' },
      { path: 'organizerUserId', select: 'name email' },
      { path: 'inviteeUserIds', select: 'name email' }
    ]);

    // Update real-time room availability cache
    try {
      const startTime = new Date(booking.start);
      const endTime = new Date(booking.end);
      const durationMinutes = booking.durationMinutes;
      const timeSlot = startTime.toTimeString().slice(0, 5); // Format: "HH:MM"
      
      await roomAvailabilityService.confirmBookingAndUpdateAvailability(
        actualRoomId,
        startTime,
        timeSlot,
        durationMinutes,
        null // No lock ID for old booking system
      );
      console.log('✅ Room availability updated successfully');
    } catch (availabilityError) {
      console.error('❌ Failed to update room availability:', availabilityError);
      // Don't fail the booking if availability update fails
    }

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
          title: booking.title,
          roomId: booking.roomId,
          organizerUserId: booking.organizerUserId,
          inviteeUserIds: booking.inviteeUserIds,
          start: booking.start,
          end: booking.end,
          durationMinutes: booking.durationMinutes,
          status: booking.status,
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
    const { date, timeSlot, duration = 60 } = req.query;
    
    console.log(`🏢 Getting meeting rooms${date && timeSlot ? ` for ${date} at ${timeSlot}` : ''}`);
    
    const rooms = await MeetingRoom.find({ 
      status: 'active',
      'availability.isActive': true 
    })
      .select('name description capacity location amenities equipment images availability isAvailable availabilityStatus currentBooking nextAvailableAt priority')
      .sort({ priority: -1, capacity: 1 });
    
    console.log(`📋 Found ${rooms.length} active rooms in database`);
    
    const roomsWithAvailability = [];
    
    for (const room of rooms) {
      // ALWAYS include basic availability flags
      let currentlyAvailable = room.isAvailable;
      let weeklySchedule = [];
      let timeSlots = [];
      
      if (date && timeSlot) {
        // Enhanced availability check for specific date/time
        const startDateTime = new Date(`${date}T${timeSlot}:00`);
        const specificTimeAvailable = room.isAvailableAt(startDateTime, parseInt(duration));
        
        // Update current availability based on specific time check
        currentlyAvailable = room.isAvailable && specificTimeAvailable;
        
        // Get weekly schedule for this day
        const dayName = startDateTime.toLocaleString('en-US', { weekday: 'long' }).toLowerCase();
        weeklySchedule = room.availability?.weeklySchedule?.[dayName] || [];
        
        // Get available time slots for the day
        const dateObj = new Date(date);
        const availableSlots = await room.getAvailableSlots(dateObj);
        timeSlots = availableSlots.map(slot => ({
          time: slot.start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
          endTime: slot.end.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
          available: slot.available,
          reason: slot.reason,
          timeRange: slot.timeRange
        }));
        
        console.log(`   🏢 ${room.name}: ${currentlyAvailable ? '✅ Available' : '❌ Unavailable'} for ${timeSlot}`);
      } else {
        // Default to room's base availability
        console.log(`   🏢 ${room.name}: ${currentlyAvailable ? '✅ Available' : '❌ Unavailable'} (base status)`);
      }
      
      roomsWithAvailability.push({
        id: room._id,
        name: room.name,
        description: room.description,
        capacity: room.capacity,
        location: room.location,
        amenities: (room.amenities || []).map(amenity => ({
          name: amenity.name,
          description: amenity.description,
          isAvailable: amenity.isAvailable
        })),
        equipment: room.equipment || [],
        images: room.images || [],
        
        // ✅ ALWAYS INCLUDE AVAILABILITY FLAGS
        available: currentlyAvailable,
        isAvailable: room.isAvailable, // Base availability
        availabilityStatus: room.availabilityStatus,
        currentBooking: room.currentBooking,
        nextAvailableAt: room.nextAvailableAt,
        
        // Enhanced availability data
        weeklySchedule: weeklySchedule,
        timeSlots: timeSlots,
        priority: room.priority
      });
    }
    
    const availableCount = roomsWithAvailability.filter(r => r.available).length;
    console.log(`✅ Returning ${roomsWithAvailability.length} rooms (${availableCount} available)`);
      
    res.status(200).json({
      success: true,
      count: roomsWithAvailability.length,
      data: roomsWithAvailability
    });
    
  } catch (error) {
    console.error('❌ Error fetching meeting rooms:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching meeting rooms',
      error: error.message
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