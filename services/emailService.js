const nodemailer = require('nodemailer');

// Email service for booking notifications [[memory:6970306]]
class EmailService {
  constructor() {
    this.transporter = null;
    this.init();
  }

  // Initialize email transporter
  init() {
    this.transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      service: 'gmail',
      auth: {
        user: process.env.ALERT_EMAIL_USER,
        pass: process.env.ALERT_EMAIL_PASS
      }
    });

    // Verify connection (optional)
    if (process.env.ALERT_EMAIL_USER && process.env.ALERT_EMAIL_PASS) {
      this.transporter.verify((error, success) => {
        if (error) {
          console.error('❌ Email service verification failed:', error);
        } else {
          console.log('✅ Email service ready');
        }
      });
    }
  }

  // Send booking confirmation emails
  async sendBookingConfirmation(booking) {
    if (!this.transporter) {
      console.log('⚠️  Email service not configured, skipping email');
      return;
    }

    const { organizer, attendees } = booking.bookingDetails;
    const room = booking.room;
    const { startTime, endTime } = booking.timeSlot;

    // Format date and time
    const meetingDate = new Date(startTime).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    
    const meetingTime = `${new Date(startTime).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    })} - ${new Date(endTime).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    })}`;

    // Email template
    const emailTemplate = this.generateBookingConfirmationTemplate({
      booking,
      room,
      meetingDate,
      meetingTime,
      organizer
    });

    // Send to organizer
    await this.sendEmail({
      to: organizer.email,
      subject: `Meeting Confirmed: ${booking.bookingDetails.title}`,
      html: emailTemplate
    });

    // Send to attendees
    if (attendees && attendees.length > 0) {
      for (const attendee of attendees) {
        if (attendee.email && attendee.email !== organizer.email) {
          const attendeeTemplate = this.generateAttendeeInvitationTemplate({
            booking,
            room,
            meetingDate,
            meetingTime,
            organizer,
            attendee
          });

          await this.sendEmail({
            to: attendee.email,
            subject: `Meeting Invitation: ${booking.bookingDetails.title}`,
            html: attendeeTemplate
          });
        }
      }
    }

    console.log(`✅ Confirmation emails sent for booking: ${booking.bookingDetails.title}`);
  }

  // Send booking cancellation emails
  async sendBookingCancellation(booking) {
    if (!this.transporter) {
      console.log('⚠️  Email service not configured, skipping email');
      return;
    }

    const { organizer, attendees } = booking.bookingDetails;
    const room = booking.room;
    const { startTime, endTime } = booking.timeSlot;

    const meetingDate = new Date(startTime).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    
    const meetingTime = `${new Date(startTime).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    })} - ${new Date(endTime).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    })}`;

    const cancellationTemplate = this.generateCancellationTemplate({
      booking,
      room,
      meetingDate,
      meetingTime,
      organizer
    });

    // Send to organizer
    await this.sendEmail({
      to: organizer.email,
      subject: `Meeting Cancelled: ${booking.bookingDetails.title}`,
      html: cancellationTemplate
    });

    // Send to attendees
    if (attendees && attendees.length > 0) {
      for (const attendee of attendees) {
        if (attendee.email && attendee.email !== organizer.email) {
          await this.sendEmail({
            to: attendee.email,
            subject: `Meeting Cancelled: ${booking.bookingDetails.title}`,
            html: cancellationTemplate
          });
        }
      }
    }

    console.log(`✅ Cancellation emails sent for booking: ${booking.bookingDetails.title}`);
  }

  // Generate booking confirmation template
  generateBookingConfirmationTemplate({ booking, room, meetingDate, meetingTime, organizer }) {
    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Meeting Confirmed</title>
        <style>
            body {
                font-family: 'Montserrat', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
                line-height: 1.6;
                color: #5A595C;
                margin: 0;
                padding: 0;
                background-color: #f8f9fa;
            }
            .container {
                max-width: 600px;
                margin: 0 auto;
                background-color: #ffffff;
                border-radius: 8px;
                overflow: hidden;
                box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
            }
            .header {
                background: linear-gradient(135deg, #003B75, #2A7DE1);
                color: white;
                padding: 30px 20px;
                text-align: center;
            }
            .header h1 {
                margin: 0;
                font-size: 28px;
                font-weight: 600;
            }
            .header p {
                margin: 10px 0 0 0;
                font-size: 16px;
                opacity: 0.9;
            }
            .content {
                padding: 30px 20px;
            }
            .meeting-card {
                background: #f8f9fa;
                border-left: 4px solid #F7941D;
                padding: 20px;
                margin: 20px 0;
                border-radius: 0 8px 8px 0;
            }
            .meeting-title {
                font-size: 22px;
                font-weight: 600;
                color: #003B75;
                margin: 0 0 10px 0;
            }
            .meeting-details {
                margin: 15px 0;
            }
            .detail-row {
                display: flex;
                margin: 8px 0;
                align-items: flex-start;
            }
            .detail-label {
                font-weight: 600;
                color: #003B75;
                min-width: 120px;
                flex-shrink: 0;
            }
            .detail-value {
                color: #5A595C;
            }
            .room-amenities {
                margin-top: 15px;
                padding-top: 15px;
                border-top: 1px solid #BEC0CC;
            }
            .amenity-tag {
                display: inline-block;
                background: #2A7DE1;
                color: white;
                padding: 4px 8px;
                border-radius: 12px;
                font-size: 12px;
                margin: 2px 4px 2px 0;
            }
            .cta-section {
                text-align: center;
                margin: 30px 0;
                padding: 20px;
                background: #f8f9fa;
                border-radius: 8px;
            }
            .btn {
                display: inline-block;
                background: linear-gradient(135deg, #F7941D, #e8850e);
                color: white;
                padding: 12px 30px;
                text-decoration: none;
                border-radius: 25px;
                font-weight: 600;
                margin: 0 10px;
                transition: all 0.3s ease;
            }
            .btn-secondary {
                background: linear-gradient(135deg, #BEC0CC, #9ca0aa);
            }
            .footer {
                background: #003B75;
                color: white;
                padding: 20px;
                text-align: center;
                font-size: 14px;
            }
            .footer p {
                margin: 5px 0;
                opacity: 0.8;
            }
            .confirmation-badge {
                background: #28a745;
                color: white;
                padding: 8px 16px;
                border-radius: 20px;
                display: inline-block;
                font-weight: 600;
                font-size: 14px;
                margin-bottom: 20px;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>🎉 Meeting Confirmed!</h1>
                <p>Your meeting room has been successfully booked</p>
            </div>

            <div class="content">
                <div class="confirmation-badge">
                    ✅ Booking Confirmed
                </div>

                <div class="meeting-card">
                    <h2 class="meeting-title">${booking.bookingDetails.title}</h2>
                    ${booking.bookingDetails.description ? `<p style="color: #5A595C; margin: 10px 0;">${booking.bookingDetails.description}</p>` : ''}
                    
                    <div class="meeting-details">
                        <div class="detail-row">
                            <span class="detail-label">📅 Date:</span>
                            <span class="detail-value">${meetingDate}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">⏰ Time:</span>
                            <span class="detail-value">${meetingTime}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">🏢 Room:</span>
                            <span class="detail-value">${room.name}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">📍 Location:</span>
                            <span class="detail-value">${room.location.fullAddress || `${room.location.building}, ${room.location.floor}, ${room.location.room}`}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">👥 Capacity:</span>
                            <span class="detail-value">${room.capacity} people</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">👤 Organizer:</span>
                            <span class="detail-value">${organizer.name} (${organizer.email})</span>
                        </div>
                    </div>

                    ${room.amenities && room.amenities.length > 0 ? `
                    <div class="room-amenities">
                        <strong style="color: #003B75;">Available Amenities:</strong><br>
                        ${room.amenities.map(amenity => `<span class="amenity-tag">${amenity.name}</span>`).join('')}
                    </div>
                    ` : ''}
                </div>

                <div class="cta-section">
                    <p style="margin-bottom: 20px; color: #5A595C;">Need to make changes to your booking?</p>
                    <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/booking-calendar" class="btn">View Booking</a>
                </div>

                <div style="background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 8px; padding: 15px; margin: 20px 0; color: #856404;">
                    <strong>📋 Important Reminders:</strong>
                    <ul style="margin: 10px 0 0 20px; padding: 0;">
                        <li>Please arrive 5 minutes before your scheduled time</li>
                        <li>Ensure all attendees are notified of the meeting details</li>
                        <li>Clean up the room after your meeting</li>
                        <li>Contact support if you need to cancel or modify your booking</li>
                    </ul>
                </div>
            </div>

            <div class="footer">
                <p><strong>MCS Holdings Company Portal</strong></p>
                <p>This is an automated message. Please do not reply to this email.</p>
                <p>For support, contact us at support@mcsholdings.com</p>
            </div>
        </div>
    </body>
    </html>
    `;
  }

  // Generate attendee invitation template
  generateAttendeeInvitationTemplate({ booking, room, meetingDate, meetingTime, organizer, attendee }) {
    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Meeting Invitation</title>
        <style>
            body {
                font-family: 'Montserrat', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
                line-height: 1.6;
                color: #5A595C;
                margin: 0;
                padding: 0;
                background-color: #f8f9fa;
            }
            .container {
                max-width: 600px;
                margin: 0 auto;
                background-color: #ffffff;
                border-radius: 8px;
                overflow: hidden;
                box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
            }
            .header {
                background: linear-gradient(135deg, #2A7DE1, #003B75);
                color: white;
                padding: 30px 20px;
                text-align: center;
            }
            .header h1 {
                margin: 0;
                font-size: 28px;
                font-weight: 600;
            }
            .header p {
                margin: 10px 0 0 0;
                font-size: 16px;
                opacity: 0.9;
            }
            .content {
                padding: 30px 20px;
            }
            .meeting-card {
                background: #f8f9fa;
                border-left: 4px solid #2A7DE1;
                padding: 20px;
                margin: 20px 0;
                border-radius: 0 8px 8px 0;
            }
            .meeting-title {
                font-size: 22px;
                font-weight: 600;
                color: #003B75;
                margin: 0 0 10px 0;
            }
            .detail-row {
                display: flex;
                margin: 8px 0;
                align-items: flex-start;
            }
            .detail-label {
                font-weight: 600;
                color: #003B75;
                min-width: 120px;
                flex-shrink: 0;
            }
            .detail-value {
                color: #5A595C;
            }
            .cta-section {
                text-align: center;
                margin: 30px 0;
                padding: 20px;
                background: #f0f8ff;
                border-radius: 8px;
                border: 1px solid #2A7DE1;
            }
            .btn {
                display: inline-block;
                background: linear-gradient(135deg, #2A7DE1, #003B75);
                color: white;
                padding: 12px 30px;
                text-decoration: none;
                border-radius: 25px;
                font-weight: 600;
                margin: 0 10px;
                transition: all 0.3s ease;
            }
            .footer {
                background: #003B75;
                color: white;
                padding: 20px;
                text-align: center;
                font-size: 14px;
            }
            .invitation-badge {
                background: #2A7DE1;
                color: white;
                padding: 8px 16px;
                border-radius: 20px;
                display: inline-block;
                font-weight: 600;
                font-size: 14px;
                margin-bottom: 20px;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>📧 You're Invited!</h1>
                <p>Meeting invitation from ${organizer.name}</p>
            </div>

            <div class="content">
                <div class="invitation-badge">
                    📅 Meeting Invitation
                </div>

                <p style="font-size: 16px; color: #5A595C;">
                    Hi ${attendee.name},<br><br>
                    You have been invited to attend the following meeting:
                </p>

                <div class="meeting-card">
                    <h2 class="meeting-title">${booking.bookingDetails.title}</h2>
                    ${booking.bookingDetails.description ? `<p style="color: #5A595C; margin: 10px 0;">${booking.bookingDetails.description}</p>` : ''}
                    
                    <div style="margin: 15px 0;">
                        <div class="detail-row">
                            <span class="detail-label">📅 Date:</span>
                            <span class="detail-value">${meetingDate}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">⏰ Time:</span>
                            <span class="detail-value">${meetingTime}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">🏢 Room:</span>
                            <span class="detail-value">${room.name}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">📍 Location:</span>
                            <span class="detail-value">${room.location.fullAddress || `${room.location.building}, ${room.location.floor}, ${room.location.room}`}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">👤 Organizer:</span>
                            <span class="detail-value">${organizer.name} (${organizer.email})</span>
                        </div>
                    </div>
                </div>

                <div class="cta-section">
                    <p style="margin-bottom: 20px; color: #003B75; font-weight: 600;">
                        Please confirm your attendance
                    </p>
                    <p style="color: #5A595C; font-size: 14px; margin-bottom: 20px;">
                        Contact the organizer directly to confirm your attendance or if you have any questions.
                    </p>
                </div>

                <div style="background: #e8f4fd; border: 1px solid #bee5eb; border-radius: 8px; padding: 15px; margin: 20px 0; color: #0c5460;">
                    <strong>💡 Meeting Tips:</strong>
                    <ul style="margin: 10px 0 0 20px; padding: 0;">
                        <li>Add this meeting to your calendar</li>
                        <li>Prepare any required materials in advance</li>
                        <li>Arrive 5 minutes early to the meeting room</li>
                        <li>Contact ${organizer.name} if you cannot attend</li>
                    </ul>
                </div>
            </div>

            <div class="footer">
                <p><strong>MCS Holdings Company Portal</strong></p>
                <p>This is an automated message. Please do not reply to this email.</p>
                <p>For questions about this meeting, please contact ${organizer.name} at ${organizer.email}</p>
            </div>
        </div>
    </body>
    </html>
    `;
  }

  // Generate cancellation template
  generateCancellationTemplate({ booking, room, meetingDate, meetingTime, organizer }) {
    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Meeting Cancelled</title>
        <style>
            body {
                font-family: 'Montserrat', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
                line-height: 1.6;
                color: #5A595C;
                margin: 0;
                padding: 0;
                background-color: #f8f9fa;
            }
            .container {
                max-width: 600px;
                margin: 0 auto;
                background-color: #ffffff;
                border-radius: 8px;
                overflow: hidden;
                box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
            }
            .header {
                background: linear-gradient(135deg, #dc3545, #bd2130);
                color: white;
                padding: 30px 20px;
                text-align: center;
            }
            .header h1 {
                margin: 0;
                font-size: 28px;
                font-weight: 600;
            }
            .content {
                padding: 30px 20px;
            }
            .meeting-card {
                background: #fff5f5;
                border-left: 4px solid #dc3545;
                padding: 20px;
                margin: 20px 0;
                border-radius: 0 8px 8px 0;
            }
            .meeting-title {
                font-size: 22px;
                font-weight: 600;
                color: #dc3545;
                margin: 0 0 10px 0;
                text-decoration: line-through;
            }
            .detail-row {
                display: flex;
                margin: 8px 0;
                align-items: flex-start;
            }
            .detail-label {
                font-weight: 600;
                color: #dc3545;
                min-width: 120px;
                flex-shrink: 0;
            }
            .detail-value {
                color: #5A595C;
            }
            .cancellation-badge {
                background: #dc3545;
                color: white;
                padding: 8px 16px;
                border-radius: 20px;
                display: inline-block;
                font-weight: 600;
                font-size: 14px;
                margin-bottom: 20px;
            }
            .footer {
                background: #003B75;
                color: white;
                padding: 20px;
                text-align: center;
                font-size: 14px;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>❌ Meeting Cancelled</h1>
                <p>This meeting has been cancelled</p>
            </div>

            <div class="content">
                <div class="cancellation-badge">
                    🚫 Cancelled
                </div>

                <p style="font-size: 16px; color: #5A595C;">
                    The following meeting has been cancelled:
                </p>

                <div class="meeting-card">
                    <h2 class="meeting-title">${booking.bookingDetails.title}</h2>
                    
                    <div style="margin: 15px 0;">
                        <div class="detail-row">
                            <span class="detail-label">📅 Date:</span>
                            <span class="detail-value">${meetingDate}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">⏰ Time:</span>
                            <span class="detail-value">${meetingTime}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">🏢 Room:</span>
                            <span class="detail-value">${room.name}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">👤 Organizer:</span>
                            <span class="detail-value">${organizer.name} (${organizer.email})</span>
                        </div>
                        ${booking.cancellationReason ? `
                        <div class="detail-row">
                            <span class="detail-label">📝 Reason:</span>
                            <span class="detail-value">${booking.cancellationReason}</span>
                        </div>
                        ` : ''}
                    </div>
                </div>

                <div style="background: #f8d7da; border: 1px solid #f5c6cb; border-radius: 8px; padding: 15px; margin: 20px 0; color: #721c24;">
                    <strong>ℹ️ What to do next:</strong>
                    <ul style="margin: 10px 0 0 20px; padding: 0;">
                        <li>Remove this meeting from your calendar</li>
                        <li>Contact the organizer if you need more information</li>
                        <li>Book a new meeting if needed through the company portal</li>
                    </ul>
                </div>
            </div>

            <div class="footer">
                <p><strong>MCS Holdings Company Portal</strong></p>
                <p>This is an automated message. Please do not reply to this email.</p>
                <p>For questions, contact ${organizer.name} at ${organizer.email}</p>
            </div>
        </div>
    </body>
    </html>
    `;
  }

  // Generic send email method
  async sendEmail({ to, subject, html }) {
    if (!this.transporter) {
      throw new Error('Email service not configured');
    }

    const mailOptions = {
      from: {
        name: 'MCS Holdings Portal',
        address: process.env.ALERT_EMAIL_USER || 'noreply@mcsholdings.com'
      },
      to,
      subject,
      html
    };

    try {
      const info = await this.transporter.sendMail(mailOptions);
      console.log(`✅ Email sent to ${to}: ${info.messageId}`);
      return info;
    } catch (error) {
      console.error(`❌ Failed to send email to ${to}:`, error);
      throw error;
    }
  }

  // Send OTP email
  async sendOTPEmail(email, otp, purpose = 'login', userName = null) {
    if (!this.transporter) {
      console.log('⚠️  Email service not configured, skipping OTP email');
      return;
    }

    const purposes = {
      signup: 'Account Verification',
      login: 'Login Verification', 
      password_reset: 'Password Reset'
    };

    const subject = `${purposes[purpose] || 'Verification'} - Your OTP Code`;
    const html = this.generateOTPEmailTemplate(email, otp, purpose, userName);

    const result = await this.sendEmail({
      to: email,
      subject,
      html
    });

    console.log(`✅ OTP email sent to ${email} for ${purpose}`);
    return result;
  }

  // Send notification email
  async sendNotificationEmail(user, notification) {
    if (!this.transporter) {
      throw new Error('Email service not configured');
    }

    const subject = `${notification.title} - MCS Holdings Portal`;
    const html = this.generateNotificationEmailTemplate(user, notification);

    return await this.sendEmail({
      to: user.email,
      subject,
      html
    });
  }

  // Generate benefit reminder email template
  generateBenefitReminderTemplate(data) {
    const { name, benefitTitle, applicationNumber, feedbackUrl, companyName, supportEmail } = data;
    
    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Follow-up: ${benefitTitle} Benefit Application</title>
        <style>
            body {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                line-height: 1.6;
                color: #333;
                margin: 0;
                padding: 0;
                background-color: #f8f9fa;
            }
            .container {
                max-width: 600px;
                margin: 0 auto;
                background: white;
                border-radius: 10px;
                box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
                overflow: hidden;
            }
            .header {
                background: linear-gradient(135deg, #2A7DE1 0%, #003B75 100%);
                color: white;
                padding: 30px;
                text-align: center;
            }
            .header h1 {
                margin: 0;
                font-size: 24px;
                font-weight: 600;
            }
            .header p {
                margin: 10px 0 0 0;
                opacity: 0.9;
                font-size: 16px;
            }
            .content {
                padding: 30px;
            }
            .benefit-card {
                background: #f0f8ff;
                border-left: 4px solid #2A7DE1;
                padding: 20px;
                margin: 20px 0;
                border-radius: 0 8px 8px 0;
            }
            .benefit-title {
                font-size: 18px;
                font-weight: 600;
                color: #003B75;
                margin: 0 0 10px 0;
            }
            .application-number {
                background: #e3f2fd;
                color: #1565c0;
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 12px;
                font-weight: 600;
                display: inline-block;
                margin-bottom: 15px;
            }
            .cta-button {
                display: inline-block;
                background: #F7941D;
                color: white;
                padding: 12px 24px;
                text-decoration: none;
                border-radius: 6px;
                font-weight: 600;
                font-size: 16px;
                margin: 20px 0;
                text-align: center;
                box-shadow: 0 2px 4px rgba(247, 148, 29, 0.3);
                transition: background-color 0.3s;
            }
            .cta-button:hover {
                background: #e8840b;
            }
            .info-box {
                background: #fff3cd;
                border: 1px solid #ffeaa7;
                border-radius: 6px;
                padding: 15px;
                margin: 20px 0;
            }
            .info-box h4 {
                margin: 0 0 10px 0;
                color: #856404;
                font-size: 16px;
            }
            .info-box p {
                margin: 5px 0;
                color: #856404;
                font-size: 14px;
            }
            .footer {
                background: #f8f9fa;
                padding: 20px 30px;
                text-align: center;
                color: #6c757d;
                font-size: 14px;
            }
            .footer a {
                color: #2A7DE1;
                text-decoration: none;
            }
            .social-links {
                margin: 15px 0;
            }
            .social-links a {
                margin: 0 10px;
                color: #6c757d;
                text-decoration: none;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>📋 Benefit Application Follow-up</h1>
                <p>We'd love to hear about your experience!</p>
            </div>

            <div class="content">
                <p>Dear ${name},</p>
                
                <p>We hope this email finds you well! About a week ago, you applied for the following benefit through our portal:</p>

                <div class="benefit-card">
                    <div class="application-number">Application #${applicationNumber}</div>
                    <div class="benefit-title">${benefitTitle}</div>
                </div>

                <p>We're committed to continuously improving our benefits program and would greatly appreciate your feedback on your experience.</p>

                <div class="info-box">
                    <h4>🤔 Quick Questions for You:</h4>
                    <p>• Did you end up applying for or subscribing to this benefit?</p>
                    <p>• How would you rate this benefit overall?</p>
                    <p>• How was your experience with the application process?</p>
                    <p>• Any suggestions for improvement?</p>
                </div>

                <p>Your feedback will take less than 2 minutes and helps us serve you and your colleagues better.</p>

                <div style="text-align: center;">
                    <a href="${feedbackUrl}" class="cta-button">
                        📝 Share Your Feedback
                    </a>
                </div>

                <p><strong>Please note:</strong> This feedback link will expire in 30 days. Your responses are confidential and will be used solely for improving our benefits program.</p>

                <p>Thank you for being a valued member of our team!</p>

                <p>Best regards,<br>
                <strong>The ${companyName} Team</strong></p>
            </div>

            <div class="footer">
                <p><strong>${companyName}</strong></p>
                <p>If you have any questions, please contact us at <a href="mailto:${supportEmail}">${supportEmail}</a></p>
                <p style="font-size: 12px; margin-top: 15px;">
                    This is an automated message. Please do not reply directly to this email.
                </p>
            </div>
        </div>
    </body>
    </html>
    `;
  }

  // Send benefit reminder email
  async sendBenefitReminderEmail(data) {
    try {
      const { email, name, benefitTitle, applicationNumber, feedbackUrl, companyName, supportEmail } = data;
      
      const subject = `Follow-up: ${benefitTitle} Benefit Application`;
      const html = this.generateBenefitReminderTemplate({
        name,
        benefitTitle,
        applicationNumber,
        feedbackUrl,
        companyName: companyName || 'MCS Holding',
        supportEmail: supportEmail || 'support@mcsholding.com'
      });

      return await this.sendEmail({
        to: email,
        subject,
        html
      });
    } catch (error) {
      console.error('Error sending benefit reminder email:', error);
      throw error;
    }
  }

  // Generate OTP email template
  generateOTPEmailTemplate(email, otp, purpose = 'login', userName = null) {
    const purposes = {
      signup: {
        title: 'Welcome to MCS Holdings!',
        subtitle: 'Complete your account setup',
        message: 'Thank you for joining MCS Holdings Portal. Please use the OTP below to verify your email and complete your account setup.',
        icon: '👋',
        color: '#28a745'
      },
      login: {
        title: 'Login Verification',
        subtitle: 'Secure access to your account',
        message: 'Please use the OTP below to securely login to your MCS Holdings Portal account.',
        icon: '🔐',
        color: '#2A7DE1'
      },
      password_reset: {
        title: 'Password Reset',
        subtitle: 'Reset your account password',
        message: 'You requested a password reset. Use the OTP below to proceed with resetting your password.',
        icon: '🔑',
        color: '#F7941D'
      }
    };

    const config = purposes[purpose] || purposes.login;
    
    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${config.title}</title>
        <style>
            body {
                font-family: 'Montserrat', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
                line-height: 1.6;
                color: #5A595C;
                margin: 0;
                padding: 0;
                background-color: #f8f9fa;
            }
            .container {
                max-width: 600px;
                margin: 0 auto;
                background-color: #ffffff;
                border-radius: 12px;
                overflow: hidden;
                box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
            }
            .header {
                background: linear-gradient(135deg, #003B75, ${config.color});
                color: white;
                padding: 40px 20px;
                text-align: center;
                position: relative;
            }
            .header::after {
                content: '';
                position: absolute;
                bottom: -20px;
                left: 50%;
                transform: translateX(-50%);
                width: 40px;
                height: 40px;
                background: white;
                border-radius: 50%;
                box-shadow: inset 0 0 0 3px ${config.color};
            }
            .header-icon {
                font-size: 48px;
                margin-bottom: 10px;
                display: block;
            }
            .header h1 {
                margin: 0 0 10px 0;
                font-size: 28px;
                font-weight: 700;
            }
            .header p {
                margin: 0;
                font-size: 16px;
                opacity: 0.9;
                font-weight: 400;
            }
            .content {
                padding: 50px 30px 30px;
                text-align: center;
            }
            .greeting {
                font-size: 18px;
                color: #003B75;
                margin-bottom: 20px;
                font-weight: 600;
            }
            .message {
                font-size: 16px;
                color: #5A595C;
                margin-bottom: 40px;
                line-height: 1.6;
            }
            .otp-container {
                background: linear-gradient(135deg, #f8f9fa, #e9ecef);
                border: 2px dashed ${config.color};
                border-radius: 12px;
                padding: 30px;
                margin: 30px 0;
                position: relative;
            }
            .otp-label {
                font-size: 14px;
                color: #003B75;
                font-weight: 600;
                text-transform: uppercase;
                letter-spacing: 1px;
                margin-bottom: 15px;
            }
            .otp-code {
                font-size: 36px;
                font-weight: 700;
                color: ${config.color};
                font-family: 'Courier New', monospace;
                letter-spacing: 8px;
                margin: 0;
                text-shadow: 2px 2px 4px rgba(0,0,0,0.1);
            }
            .otp-timer {
                font-size: 14px;
                color: #dc3545;
                margin-top: 15px;
                font-weight: 600;
            }
            .instructions {
                background: #e3f2fd;
                border-left: 4px solid #2A7DE1;
                padding: 20px;
                margin: 30px 0;
                border-radius: 0 8px 8px 0;
                text-align: left;
            }
            .instructions h3 {
                margin: 0 0 15px 0;
                color: #003B75;
                font-size: 16px;
            }
            .instructions ul {
                margin: 0;
                padding-left: 20px;
                color: #5A595C;
            }
            .instructions li {
                margin-bottom: 8px;
                font-size: 14px;
            }
            .security-notice {
                background: #fff3cd;
                border: 1px solid #ffeaa7;
                border-radius: 8px;
                padding: 20px;
                margin: 25px 0;
                text-align: left;
            }
            .security-notice h4 {
                margin: 0 0 10px 0;
                color: #856404;
                font-size: 16px;
                font-weight: 600;
            }
            .security-notice p {
                margin: 0;
                color: #856404;
                font-size: 14px;
            }
            .footer {
                background: #003B75;
                color: white;
                padding: 30px 20px;
                text-align: center;
                font-size: 14px;
            }
            .footer p {
                margin: 8px 0;
                opacity: 0.9;
            }
            .footer strong {
                color: #F7941D;
            }
            .divider {
                height: 2px;
                background: linear-gradient(90deg, transparent, ${config.color}, transparent);
                margin: 30px 0;
                border-radius: 1px;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <span class="header-icon">${config.icon}</span>
                <h1>${config.title}</h1>
                <p>${config.subtitle}</p>
            </div>

            <div class="content">
                <div class="greeting">
                    Hello ${userName ? userName : 'there'}! 👋
                </div>

                <div class="message">
                    ${config.message}
                </div>

                <div class="otp-container">
                    <div class="otp-label">Your Verification Code</div>
                    <div class="otp-code">${otp}</div>
                    <div class="otp-timer">⏰ Expires in 10 minutes</div>
                </div>

                <div class="divider"></div>

                <div class="instructions">
                    <h3>📋 How to use this code:</h3>
                    <ul>
                        <li>Return to the MCS Holdings Portal login page</li>
                        <li>Enter this 6-digit code in the verification field</li>
                        <li>Click "Verify" to complete the process</li>
                        <li>The code expires in 10 minutes for security</li>
                    </ul>
                </div>

                <div class="security-notice">
                    <h4>🔒 Security Notice</h4>
                    <p>
                        This code is sensitive information. Never share it with anyone. 
                        MCS Holdings will never ask for your verification code via phone, email, or any other method.
                        If you didn't request this code, please contact IT support immediately.
                    </p>
                </div>
            </div>

            <div class="footer">
                <p><strong>MCS Holdings</strong> Company Portal</p>
                <p>This is an automated security message</p>
                <p>Do not reply to this email</p>
                <p style="margin-top: 15px; font-size: 12px; opacity: 0.7;">
                    For technical support, contact your system administrator
                </p>
            </div>
        </div>
    </body>
    </html>
    `;
  }

  // Generate notification email template
  generateNotificationEmailTemplate(user, notification) {
    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${notification.title}</title>
        <style>
            body {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
                background-color: #f8f9fa;
            }
            .container {
                background: white;
                border-radius: 10px;
                box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
                overflow: hidden;
            }
            .header {
                background: linear-gradient(135deg, #003B75 0%, #2A7DE1 100%);
                color: white;
                padding: 30px;
                text-align: center;
            }
            .header h1 {
                margin: 0;
                font-size: 24px;
                font-weight: 600;
            }
            .notification-icon {
                background: rgba(255, 255, 255, 0.2);
                border-radius: 50%;
                width: 60px;
                height: 60px;
                display: flex;
                align-items: center;
                justify-content: center;
                margin: 0 auto 20px;
                font-size: 24px;
            }
            .content {
                padding: 30px;
            }
            .notification-type {
                background: ${this.getNotificationTypeColor(notification.type)};
                color: white;
                padding: 6px 12px;
                border-radius: 20px;
                font-size: 12px;
                font-weight: 600;
                text-transform: uppercase;
                display: inline-block;
                margin-bottom: 20px;
            }
            .message {
                background: #f8f9fa;
                border-left: 4px solid #2A7DE1;
                padding: 20px;
                margin: 20px 0;
                border-radius: 0 8px 8px 0;
                font-size: 16px;
            }
            .timestamp {
                color: #6c757d;
                font-size: 14px;
                margin-top: 20px;
                padding-top: 20px;
                border-top: 1px solid #e9ecef;
            }
            .footer {
                background: #f8f9fa;
                padding: 20px 30px;
                text-align: center;
                color: #6c757d;
                font-size: 12px;
            }
            .logo {
                max-width: 120px;
                height: auto;
                margin-bottom: 10px;
            }
            .portal-link {
                display: inline-block;
                background: #F7941D;
                color: white;
                padding: 12px 24px;
                text-decoration: none;
                border-radius: 5px;
                font-weight: 600;
                margin-top: 20px;
            }
            .portal-link:hover {
                background: #e6851a;
                color: white;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <div class="notification-icon">
                    📢
                </div>
                <h1>MCS Holdings Portal</h1>
                <p style="margin: 0; opacity: 0.9;">New Notification</p>
            </div>
            
            <div class="content">
                <span class="notification-type">${notification.type}</span>
                <h2 style="margin: 0 0 10px 0; color: #003B75;">${notification.title}</h2>
                
                <div class="message">
                    ${notification.message}
                </div>
                
                <p>Hello ${user.name || 'Team Member'},</p>
                <p>You have received a new notification from the MCS Holdings Portal.</p>
                
                <div style="text-align: center;">
                    <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/notifications" class="portal-link">
                        View in Portal
                    </a>
                </div>
                
                <div class="timestamp">
                    <strong>Date:</strong> ${new Date(notification.createdAt).toLocaleString()}<br>
                    <strong>Priority:</strong> ${notification.metadata?.priority?.toUpperCase() || 'NORMAL'}
                </div>
            </div>
            
            <div class="footer">
                <p><strong>MCS Holdings Portal</strong></p>
                <p>This is an automated notification from the MCS Holdings company portal.</p>
                <p style="margin-top: 15px; font-size: 11px;">
                    Please do not reply to this email. For support, contact your system administrator.
                </p>
            </div>
        </div>
    </body>
    </html>`;
  }

  // Get notification type color for email styling
  getNotificationTypeColor(type) {
    const colorMap = {
      booking: '#28a745',    // Green
      announcement: '#007bff', // Blue
      benefit: '#17a2b8',    // Cyan
      quote: '#F7941D',      // Orange
      system: '#ffc107',     // Yellow
      photo: '#6c757d',      // Gray
      broadcast: '#007bff'   // Blue
    };
    return colorMap[type] || '#007bff';
  }
}

// Export singleton instance
const emailService = new EmailService();
module.exports = emailService;
