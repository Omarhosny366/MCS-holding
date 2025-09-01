const nodemailer = require('nodemailer');

class SimpleEmailService {
  constructor() {
    this.transporter = null;
    this.init();
  }

  // Initialize email transporter
  init() {
    try {
      this.transporter = nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 587,
        secure: false, // Use TLS
        service: 'gmail',
        auth: {
          user: process.env.ALERT_EMAIL_USER,
          pass: process.env.ALERT_EMAIL_PASS
        }
      });

      // Verify connection
      if (process.env.ALERT_EMAIL_USER && process.env.ALERT_EMAIL_PASS) {
        this.transporter.verify((error, success) => {
          if (error) {
            console.error('❌ Email service verification failed:', error);
          } else {
            console.log('✅ Simple email service ready and verified');
          }
        });
      } else {
        console.log('⚠️  Email credentials not configured');
      }
    } catch (error) {
      console.error('❌ Failed to initialize email service:', error);
    }
  }

  /**
   * Send booking confirmation email (simple version without ICS)
   */
  async sendBookingConfirmation(booking) {
    if (!this.transporter) {
      console.log('⚠️  Email service not configured, skipping email');
      return { success: false, message: 'Email service not configured' };
    }

    try {
      console.log(`📧 Sending booking confirmation email for: ${booking.title || booking.bookingDetails?.title}`);
      
      // Extract booking details - handle both old and new booking formats
      const title = booking.title || booking.bookingDetails?.title;
      const startTime = booking.start || booking.startTime || booking.timeSlot?.startTime;
      const endTime = booking.end || booking.endTime || booking.timeSlot?.endTime;
      const roomName = booking.roomId?.name || booking.room?.name || 'Meeting Room';
      const organizerName = booking.organizerUserId?.name || booking.bookedBy?.name || booking.bookingDetails?.organizer?.name || 'Organizer';
      const organizerEmail = booking.organizerUserId?.email || booking.bookedBy?.email || booking.bookingDetails?.organizer?.email;
      
      if (!organizerEmail) {
        console.log('❌ No organizer email found, cannot send confirmation');
        return { success: false, message: 'No organizer email found' };
      }

      // Format dates
      const startDate = new Date(startTime);
      const endDate = new Date(endTime);
      
      const meetingDate = startDate.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
      
      const meetingTime = `${startDate.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit'
      })} - ${endDate.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit'
      })}`;

      // Create email content
      const subject = `Meeting Confirmed: ${title}`;
      const htmlContent = this.generateSimpleEmailTemplate({
        title,
        organizerName,
        meetingDate,
        meetingTime,
        roomName,
        bookingId: booking._id
      });

      // Send email
      const mailOptions = {
        from: {
          name: 'MCS Holdings Portal',
          address: process.env.ALERT_EMAIL_USER || 'noreply@mcsholdings.com'
        },
        to: organizerEmail,
        subject: subject,
        html: htmlContent
      };

      const info = await this.transporter.sendMail(mailOptions);
      console.log(`✅ Booking confirmation email sent to ${organizerEmail}: ${info.messageId}`);
      
      // Send to invitees if any
      const invitees = booking.inviteeUserIds || [];
      for (const invitee of invitees) {
        if (invitee.email && invitee.email !== organizerEmail) {
          try {
            const inviteeMailOptions = {
              ...mailOptions,
              to: invitee.email,
              subject: `Meeting Invitation: ${title}`
            };
            
            const inviteeInfo = await this.transporter.sendMail(inviteeMailOptions);
            console.log(`✅ Invitation email sent to ${invitee.email}: ${inviteeInfo.messageId}`);
          } catch (inviteeError) {
            console.error(`❌ Failed to send invitation to ${invitee.email}:`, inviteeError);
          }
        }
      }

      return { success: true, messageId: info.messageId };

    } catch (error) {
      console.error('❌ Failed to send booking confirmation email:', error);
      return { success: false, message: error.message };
    }
  }

  /**
   * Generate simple email template
   */
  generateSimpleEmailTemplate({ title, organizerName, meetingDate, meetingTime, roomName, bookingId }) {
    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Meeting Confirmed</title>
        <style>
            body {
                font-family: Arial, sans-serif;
                line-height: 1.6;
                color: #333;
                margin: 0;
                padding: 20px;
                background-color: #f4f4f4;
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
                font-size: 24px;
            }
            .content {
                padding: 30px 20px;
            }
            .meeting-details {
                background: #f8f9fa;
                border-left: 4px solid #F7941D;
                padding: 20px;
                margin: 20px 0;
                border-radius: 0 8px 8px 0;
            }
            .detail-row {
                margin: 10px 0;
                display: flex;
                align-items: flex-start;
            }
            .detail-label {
                font-weight: bold;
                color: #003B75;
                min-width: 100px;
                margin-right: 10px;
            }
            .detail-value {
                color: #555;
            }
            .confirmation-badge {
                background: #28a745;
                color: white;
                padding: 8px 16px;
                border-radius: 20px;
                display: inline-block;
                font-weight: bold;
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
            .footer p {
                margin: 5px 0;
                opacity: 0.8;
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

                <p>Hello ${organizerName},</p>
                <p>Your meeting has been successfully scheduled! Here are the details:</p>

                <div class="meeting-details">
                    <h3 style="margin-top: 0; color: #003B75;">${title}</h3>
                    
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
                        <span class="detail-value">${roomName}</span>
                    </div>
                    
                    <div class="detail-row">
                        <span class="detail-label">📋 Booking ID:</span>
                        <span class="detail-value">${bookingId}</span>
                    </div>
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

                <p>Add this meeting to your calendar manually or contact IT for calendar integration.</p>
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

  /**
   * Test email service
   */
  async testEmail(toEmail = 'test@example.com') {
    if (!this.transporter) {
      return { success: false, message: 'Email service not configured' };
    }

    try {
      const testMailOptions = {
        from: {
          name: 'MCS Holdings Portal',
          address: process.env.ALERT_EMAIL_USER || 'noreply@mcsholdings.com'
        },
        to: toEmail,
        subject: 'Test Email - MCS Holdings Booking System',
        html: `
          <h2>✅ Email Service Test</h2>
          <p>This is a test email from the MCS Holdings booking system.</p>
          <p>If you received this email, the email service is working correctly!</p>
          <p>Timestamp: ${new Date().toISOString()}</p>
        `
      };

      const info = await this.transporter.sendMail(testMailOptions);
      console.log(`✅ Test email sent successfully: ${info.messageId}`);
      return { success: true, messageId: info.messageId };

    } catch (error) {
      console.error('❌ Failed to send test email:', error);
      return { success: false, message: error.message };
    }
  }
}

// Export singleton
const simpleEmailService = new SimpleEmailService();
module.exports = simpleEmailService;
