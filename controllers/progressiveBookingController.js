const Booking = require('../models/Booking');
const MeetingRoom = require('../models/MeetingRoom');
const User = require('../models/User');
const nodemailer = require('nodemailer');
const asyncHandler = require('express-async-handler');
const mongoose = require('mongoose');

// Initialize nodemailer transporter
const createTransporter = () => {
  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 587,
    secure: false,
    service: 'gmail',
    auth: {
      user: process.env.ALERT_EMAIL_USER,
      pass: process.env.ALERT_EMAIL_PASS
    }
  });
};

// @desc    Get available rooms for a specific date
// @route   GET /api/progressive-booking/available-rooms
// @access  Public
const getAvailableRooms = asyncHandler(async (req, res) => {
  try {
    const { date } = req.query;

    if (!date) {
      return res.status(400).json({
        success: false,
        message: 'Date parameter is required'
      });
    }

    console.log(`🗓️ Getting available rooms for date: ${date}`);

    // Parse the date and get start/end of day
    const targetDate = new Date(date);
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    // Get all active rooms
    const allRooms = await MeetingRoom.find({
      status: 'active',
      'availability.isActive': true
    }).select('name description capacity location amenities images priority');

    console.log(`📋 Found ${allRooms.length} active rooms`);

    // Check availability for each room
    const roomsWithAvailability = [];

    for (const room of allRooms) {
      // Get existing bookings for this room on this date
      const existingBookings = await Booking.find({
        roomId: room._id,
        status: 'confirmed',
        $or: [
          {
            start: { $gte: startOfDay, $lt: endOfDay }
          },
          {
            end: { $gt: startOfDay, $lte: endOfDay }
          },
          {
            start: { $lt: startOfDay },
            end: { $gt: endOfDay }
          }
        ]
      }).select('start end title');

      // Check if room has any availability during business hours (8 AM - 6 PM)
      const businessStartHour = 8;
      const businessEndHour = 18;
      let hasAvailableSlot = false;

      // Check each 30-minute slot during business hours
      for (let hour = businessStartHour; hour < businessEndHour; hour++) {
        for (let minute = 0; minute < 60; minute += 30) {
          const slotStart = new Date(targetDate);
          slotStart.setHours(hour, minute, 0, 0);
          const slotEnd = new Date(slotStart);
          slotEnd.setMinutes(slotEnd.getMinutes() + 30);

          // Check if this slot conflicts with any existing booking
          const hasConflict = existingBookings.some(booking => 
            (slotStart < booking.end && slotEnd > booking.start)
          );

          if (!hasConflict) {
            hasAvailableSlot = true;
            break;
          }
        }
        if (hasAvailableSlot) break;
      }

      // Calculate total booked hours for this day
      let totalBookedMinutes = 0;
      existingBookings.forEach(booking => {
        const bookingStart = Math.max(booking.start, startOfDay);
        const bookingEnd = Math.min(booking.end, endOfDay);
        const duration = Math.max(0, (bookingEnd - bookingStart) / (1000 * 60));
        totalBookedMinutes += duration;
      });

      const utilizationPercentage = Math.round((totalBookedMinutes / (10 * 60)) * 100); // 10 hours = business day

      roomsWithAvailability.push({
        id: room._id,
        name: room.name,
        description: room.description,
        capacity: room.capacity,
        location: {
          building: room.location?.building || '',
          floor: room.location?.floor || '',
          room: room.location?.room || '',
          fullLocation: `${room.location?.building || ''}, ${room.location?.floor || ''}, ${room.location?.room || ''}`
        },
        amenities: (room.amenities || []).filter(a => a.isAvailable).map(a => a.name),
        images: room.images || [],
        priority: room.priority || 1,
        available: hasAvailableSlot,
        bookingCount: existingBookings.length,
        utilizationPercentage,
        existingBookings: existingBookings.map(b => ({
          title: b.title,
          start: b.start,
          end: b.end
        }))
      });
    }

    // Sort by availability first, then by priority
    roomsWithAvailability.sort((a, b) => {
      if (a.available !== b.available) {
        return b.available - a.available; // Available rooms first
      }
      return (b.priority || 1) - (a.priority || 1); // Then by priority
    });

    const availableCount = roomsWithAvailability.filter(r => r.available).length;
    
    console.log(`✅ Returning ${roomsWithAvailability.length} rooms (${availableCount} available)`);

    res.status(200).json({
      success: true,
      data: {
        date,
        rooms: roomsWithAvailability,
        totalRooms: roomsWithAvailability.length,
        availableRooms: availableCount,
        unavailableRooms: roomsWithAvailability.length - availableCount
      }
    });

  } catch (error) {
    console.error('❌ Error getting available rooms:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving available rooms',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Get available time slots for a specific room on a specific date
// @route   GET /api/progressive-booking/available-slots
// @access  Public
const getAvailableSlots = asyncHandler(async (req, res) => {
  try {
    const { roomId, date } = req.query;

    if (!roomId || !date) {
      return res.status(400).json({
        success: false,
        message: 'Room ID and date parameters are required'
      });
    }

    console.log(`🕐 Getting available slots for room ${roomId} on ${date}`);

    // Check if room exists
    const room = await MeetingRoom.findById(roomId).select('name location');
    if (!room) {
      return res.status(404).json({
        success: false,
        message: 'Room not found'
      });
    }

    // Parse the date
    const targetDate = new Date(date);
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    // Get existing bookings for this room on this date
    const existingBookings = await Booking.find({
      roomId: roomId,
      status: 'confirmed',
      $or: [
        {
          start: { $gte: startOfDay, $lt: endOfDay }
        },
        {
          end: { $gt: startOfDay, $lte: endOfDay }
        },
        {
          start: { $lt: startOfDay },
          end: { $gt: endOfDay }
        }
      ]
    }).select('start end title organizerUserId').populate('organizerUserId', 'name email');

    console.log(`📅 Found ${existingBookings.length} existing bookings for this room`);

    // Generate time slots (every 30 minutes from 8 AM to 6 PM)
    const businessStartHour = 8;
    const businessEndHour = 18;
    const slots = [];
    const now = new Date();

    for (let hour = businessStartHour; hour < businessEndHour; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        const slotStart = new Date(targetDate);
        slotStart.setHours(hour, minute, 0, 0);
        const slotEnd = new Date(slotStart);
        slotEnd.setMinutes(slotEnd.getMinutes() + 30);

        // Skip past slots for today
        if (targetDate.toDateString() === now.toDateString() && slotStart < now) {
          continue;
        }

        // Check if this slot conflicts with any existing booking
        const conflictingBooking = existingBookings.find(booking => 
          (slotStart < booking.end && slotEnd > booking.start)
        );

        const timeString = slotStart.toLocaleTimeString('en-GB', { 
          hour: '2-digit', 
          minute: '2-digit' 
        });

        slots.push({
          time: timeString,
          startTime: slotStart,
          endTime: slotEnd,
          available: !conflictingBooking,
          conflictingBooking: conflictingBooking ? {
            title: conflictingBooking.title,
            organizer: conflictingBooking.organizerUserId?.name || 'Unknown',
            start: conflictingBooking.start,
            end: conflictingBooking.end
          } : null,
          // Calculate available durations from this slot
          availableDurations: []
        });
      }
    }

    // Calculate available durations for each slot
    for (const slot of slots) {
      if (!slot.available) {
        slot.availableDurations = [];
        continue;
      }

      const possibleDurations = [30, 60, 90, 120]; // minutes
      slot.availableDurations = [];

      for (const duration of possibleDurations) {
        const requiredEndTime = new Date(slot.startTime);
        requiredEndTime.setMinutes(requiredEndTime.getMinutes() + duration);

        // Check if this duration would conflict with any booking
        const wouldConflict = existingBookings.some(booking => 
          (slot.startTime < booking.end && requiredEndTime > booking.start)
        );

        // Check if it goes beyond business hours
        const beyondBusinessHours = requiredEndTime.getHours() >= businessEndHour;

        if (!wouldConflict && !beyondBusinessHours) {
          slot.availableDurations.push(duration);
        }
      }
    }

    const availableSlots = slots.filter(s => s.available);
    const bookedSlots = slots.filter(s => !s.available);

    console.log(`✅ Generated ${slots.length} total slots (${availableSlots.length} available, ${bookedSlots.length} booked)`);

    res.status(200).json({
      success: true,
      data: {
        roomId,
        roomName: room.name,
        roomLocation: room.location,
        date,
        slots: slots,
        summary: {
          totalSlots: slots.length,
          availableSlots: availableSlots.length,
          bookedSlots: bookedSlots.length,
          utilizationPercentage: Math.round((bookedSlots.length / slots.length) * 100)
        }
      }
    });

  } catch (error) {
    console.error('❌ Error getting available slots:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving available time slots',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Create booking with progressive flow
// @route   POST /api/progressive-booking/create-booking
// @access  Public
const createBooking = asyncHandler(async (req, res) => {
  try {
    const {
      roomId,
      date,
      timeSlot, // e.g., "09:00"
      durationMinutes,
      title,
      description,
      organizerUserId,
      inviteeUserIds = []
    } = req.body;

    console.log('📝 Creating progressive booking:', {
      roomId,
      date,
      timeSlot,
      durationMinutes,
      title,
      organizerUserId,
      inviteeUserIds
    });

    // Validation
    if (!roomId || !date || !timeSlot || !durationMinutes || !title || !organizerUserId) {
      return res.status(400).json({
        success: false,
        message: 'All required fields must be provided',
        required: ['roomId', 'date', 'timeSlot', 'durationMinutes', 'title', 'organizerUserId']
      });
    }

    // Validate duration
    if (![30, 60, 90, 120].includes(parseInt(durationMinutes))) {
      return res.status(400).json({
        success: false,
        message: 'Duration must be 30, 60, 90, or 120 minutes'
      });
    }

    // Check if room exists
    const room = await MeetingRoom.findById(roomId);
    if (!room || room.status !== 'active') {
      return res.status(404).json({
        success: false,
        message: 'Room not found or not active'
      });
    }

    // Check if organizer exists
    const organizer = await User.findById(organizerUserId);
    if (!organizer) {
      return res.status(404).json({
        success: false,
        message: 'Organizer user not found'
      });
    }

    // Get invitees if provided
    let invitees = [];
    if (inviteeUserIds.length > 0) {
      invitees = await User.find({ _id: { $in: inviteeUserIds } });
      console.log(`👥 Found ${invitees.length} invitees`);
    }

    // Parse start and end times
    const [hours, minutes] = timeSlot.split(':');
    const startTime = new Date(date);
    startTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);
    const endTime = new Date(startTime);
    endTime.setMinutes(endTime.getMinutes() + parseInt(durationMinutes));

    console.log('⏰ Booking times:', {
      startTime: startTime.toISOString(),
      endTime: endTime.toISOString()
    });

    // Use database transaction for atomic booking creation
    const session = await mongoose.startSession();
    let booking;

    try {
      await session.withTransaction(async () => {
        // Check for conflicts within transaction
        const conflicts = await Booking.find({
          roomId: roomId,
          status: 'confirmed',
          $or: [
            {
              start: { $lt: endTime },
              end: { $gt: startTime }
            }
          ]
        }).session(session);

        if (conflicts.length > 0) {
          throw new Error('BOOKING_CONFLICT');
        }

        // Create the booking
        booking = new Booking({
          roomId: roomId,
          title: title,
          description: description || '',
          organizerUserId: organizerUserId,
          inviteeUserIds: inviteeUserIds,
          start: startTime,
          end: endTime,
          durationMinutes: parseInt(durationMinutes),
          status: 'confirmed'
        });

        await booking.save({ session });
        console.log('✅ Booking created:', booking._id);
      });

    } catch (transactionError) {
      if (transactionError.message === 'BOOKING_CONFLICT') {
        return res.status(409).json({
          success: false,
          message: 'Time slot is no longer available',
          code: 'TIME_CONFLICT'
        });
      }
      throw transactionError;
    } finally {
      await session.endSession();
    }

    // Populate the booking with related data
    await booking.populate([
      { path: 'roomId', select: 'name location capacity amenities' },
      { path: 'organizerUserId', select: 'name email phone department' },
      { path: 'inviteeUserIds', select: 'name email phone department' }
    ]);

    // Update room availability in MeetingRoom model
    try {
      const timeSlotString = timeSlot;
      const endTimeSlot = endTime.toLocaleTimeString('en-GB', { 
        hour: '2-digit', 
        minute: '2-digit' 
      });

      await room.blockTimeSlot(
        date,
        timeSlotString,
        endTimeSlot,
        booking._id,
        'booked'
      );
      console.log('✅ Room availability updated');
    } catch (availabilityError) {
      console.error('❌ Failed to update room availability:', availabilityError);
      // Don't fail the booking if availability update fails
    }

    // Send email invitations
    try {
      await sendBookingEmails(booking, organizer, invitees, room);
      console.log('✅ Email invitations sent');
    } catch (emailError) {
      console.error('❌ Failed to send emails:', emailError);
      // Don't fail the booking if email fails
    }

    res.status(201).json({
      success: true,
      message: 'Booking created successfully',
      data: {
        booking: {
          id: booking._id,
          roomId: booking.roomId._id,
          roomName: booking.roomId.name,
          title: booking.title,
          description: booking.description,
          organizer: {
            id: booking.organizerUserId._id,
            name: booking.organizerUserId.name,
            email: booking.organizerUserId.email
          },
          invitees: booking.inviteeUserIds.map(user => ({
            id: user._id,
            name: user.name,
            email: user.email
          })),
          start: booking.start,
          end: booking.end,
          durationMinutes: booking.durationMinutes,
          status: booking.status,
          createdAt: booking.createdAt
        }
      }
    });

  } catch (error) {
    console.error('❌ Error creating booking:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating booking',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Helper function to send booking emails
const sendBookingEmails = async (booking, organizer, invitees, room) => {
  const transporter = createTransporter();
  
  if (!process.env.ALERT_EMAIL_USER || !process.env.ALERT_EMAIL_PASS) {
    console.log('⚠️ Email credentials not configured, skipping emails');
    return;
  }

  // Verify email configuration
  try {
    await transporter.verify();
    console.log('✅ Email transporter verified');
  } catch (error) {
    console.error('❌ Email transporter verification failed:', error);
    return;
  }

  const formatDateTime = (date) => {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Africa/Cairo'
    }).format(date);
  };

  const startFormatted = formatDateTime(booking.start);
  const endFormatted = formatDateTime(booking.end);

  // Create calendar invite content (simple text format)
  const calendarContent = `
BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//MCS Holding//Meeting Room Booking//EN
BEGIN:VEVENT
UID:${booking._id}@mcsholding.com
DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z
DTSTART:${booking.start.toISOString().replace(/[-:]/g, '').split('.')[0]}Z
DTEND:${booking.end.toISOString().replace(/[-:]/g, '').split('.')[0]}Z
SUMMARY:${booking.title}
DESCRIPTION:${booking.description || ''}
LOCATION:${room.location?.fullAddress || `${room.location?.building}, ${room.location?.floor}, ${room.location?.room}`}
ORGANIZER:MAILTO:${organizer.email}
STATUS:CONFIRMED
BEGIN:VALARM
TRIGGER:-PT15M
ACTION:DISPLAY
DESCRIPTION:Reminder: ${booking.title}
END:VALARM
END:VEVENT
END:VCALENDAR
`.trim();

  // Email template
  const generateEmailHTML = (recipientType, recipient) => {
    const isOrganizer = recipientType === 'organizer';
    
    return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #007bff; color: white; padding: 20px; text-align: center; }
            .content { padding: 20px; background: #f9f9f9; }
            .details { background: white; padding: 15px; margin: 10px 0; border-left: 4px solid #007bff; }
            .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
            .btn { display: inline-block; padding: 10px 20px; background: #007bff; color: white; text-decoration: none; border-radius: 4px; }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>${isOrganizer ? 'Meeting Confirmed' : 'Meeting Invitation'}</h1>
            </div>
            
            <div class="content">
                <p>Hello ${recipient.name},</p>
                
                <p>${isOrganizer ? 
                  `Your meeting "${booking.title}" has been successfully booked.` :
                  `You are invited to attend "${booking.title}".`
                }</p>
                
                <div class="details">
                    <h3>📅 Meeting Details</h3>
                    <p><strong>Title:</strong> ${booking.title}</p>
                    ${booking.description ? `<p><strong>Description:</strong> ${booking.description}</p>` : ''}
                    <p><strong>Date & Time:</strong> ${startFormatted}</p>
                    <p><strong>Duration:</strong> ${booking.durationMinutes} minutes</p>
                    <p><strong>End Time:</strong> ${endFormatted}</p>
                    <p><strong>Room:</strong> ${room.name}</p>
                    <p><strong>Location:</strong> ${room.location?.building}, ${room.location?.floor}, ${room.location?.room}</p>
                    <p><strong>Organizer:</strong> ${organizer.name} (${organizer.email})</p>
                    ${invitees.length > 0 ? `<p><strong>Attendees:</strong> ${invitees.map(inv => inv.name).join(', ')}</p>` : ''}
                </div>
                
                <p style="margin-top: 20px;">
                    Please add this meeting to your calendar and arrive on time.
                </p>
                
                <p>
                    <strong>Note:</strong> A calendar invitation (.ics) file has been attached to help you add this meeting to your calendar.
                </p>
            </div>
            
            <div class="footer">
                <p>This is an automated message from MCS Holding Meeting Room Booking System.</p>
                <p>For questions, please contact the meeting organizer.</p>
            </div>
        </div>
    </body>
    </html>
    `;
  };

  // Send email to organizer
  try {
    await transporter.sendMail({
      from: `"MCS Meeting Rooms" <${process.env.ALERT_EMAIL_USER}>`,
      to: organizer.email,
      subject: `✅ Meeting Confirmed: ${booking.title}`,
      html: generateEmailHTML('organizer', organizer),
      attachments: [{
        filename: 'meeting-invite.ics',
        content: calendarContent,
        contentType: 'text/calendar'
      }]
    });
    console.log(`📧 Confirmation email sent to organizer: ${organizer.email}`);
  } catch (error) {
    console.error('❌ Failed to send email to organizer:', error);
  }

  // Send emails to invitees
  for (const invitee of invitees) {
    try {
      await transporter.sendMail({
        from: `"MCS Meeting Rooms" <${process.env.ALERT_EMAIL_USER}>`,
        to: invitee.email,
        cc: organizer.email, // CC the organizer
        subject: `📅 Meeting Invitation: ${booking.title}`,
        html: generateEmailHTML('invitee', invitee),
        attachments: [{
          filename: 'meeting-invite.ics',
          content: calendarContent,
          contentType: 'text/calendar'
        }]
      });
      console.log(`📧 Invitation sent to: ${invitee.email}`);
    } catch (error) {
      console.error(`❌ Failed to send email to ${invitee.email}:`, error);
    }
  }
};

// @desc    Search users for booking invitations
// @route   GET /api/progressive-booking/search-users
// @access  Public
const searchUsers = asyncHandler(async (req, res) => {
  try {
    const { q, limit = 10 } = req.query;

    console.log('🔍 Progressive booking user search:', q);

    // Validate search query
    if (!q || q.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Search query must be at least 2 characters long'
      });
    }

    // Search users for invitation
    const users = await User.find({
      $and: [
        {
          $or: [
            { name: new RegExp(q.trim(), 'i') },
            { email: new RegExp(q.trim(), 'i') },
            { department: new RegExp(q.trim(), 'i') }
          ]
        },
        { isActive: true }
      ]
    })
      .select('name email department phone profile.position')
      .sort({ name: 1 })
      .limit(parseInt(limit));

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
        query: q.trim()
      }
    });

  } catch (error) {
    console.error('❌ Progressive booking user search error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to search users for invitation',
      error: error.message
    });
  }
});

module.exports = {
  getAvailableRooms,
  getAvailableSlots,
  createBooking,
  searchUsers
};
