const nodemailer = require('nodemailer');
const ical = require('ical-generator');
const EmailLog = require('../models/EmailLog');
const moment = require('moment-timezone');

// Set timezone to Africa/Cairo as specified
const TIMEZONE = 'Africa/Cairo';

// Utility function to get Cairo timezone date
const getCairoDate = (date) => {
  return moment.tz(date, TIMEZONE);
};

class NewEmailService {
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
          console.log('✅ New Email service ready with ICS support');
        }
      });
    }
  }

  // Generate ICS calendar event
  generateICSEvent(booking) {
    const calendar = new ical.ICalCalendar({
      domain: process.env.DOMAIN || 'mcsholdings.com',
      prodId: '//MCS Holdings//Meeting Booking//EN',
      name: 'MCS Holdings Meeting',
      timezone: TIMEZONE
    });

    const startTime = getCairoDate(booking.start);
    const endTime = getCairoDate(booking.end);

    const event = calendar.createEvent({
      uid: booking._id.toString(), // Use booking ID as UID
      start: startTime.toDate(),
      end: endTime.toDate(),
      summary: booking.title,
      description: `Meeting organized by ${booking.organizerUserId.name}`,
      location: `${booking.roomId.name} - ${booking.roomId.location}`,
      organizer: {
        name: booking.organizerUserId.name,
        email: booking.organizerUserId.email
      },
      attendees: booking.inviteeUserIds.map(invitee => ({
        name: invitee.name,
        email: invitee.email,
        rsvp: true
      })),
      status: 'confirmed',
      busyStatus: 'busy',
      sequence: 0,
      method: 'REQUEST'
    });

    return calendar.toString();
  }

  // Send booking confirmation emails
  async sendBookingConfirmation(booking) {
    if (!this.transporter) {
      console.log('⚠️  Email service not configured, skipping email');
      return;
    }

    const startTime = getCairoDate(booking.start);
    const endTime = getCairoDate(booking.end);
    
    const meetingDate = startTime.format('dddd, MMMM Do, YYYY');
    const meetingTime = `${startTime.format('HH:mm')} - ${endTime.format('HH:mm')} (${TIMEZONE})`;

    // Generate ICS attachment
    const icsContent = this.generateICSEvent(booking);

    // Email to organizer
    const organizerEmailData = {
      bookingId: booking._id,
      to: [booking.organizerUserId.email],
      cc: [],
      subject: `Meeting Confirmed: ${booking.title}`,
      body: this.generateOrganizerConfirmationTemplate(booking, meetingDate, meetingTime),
      hasIcsAttachment: true
    };

    const organizerEmailLog = await EmailLog.logEmail(organizerEmailData);

    try {
      await this.sendEmail({
        to: booking.organizerUserId.email,
        subject: organizerEmailData.subject,
        html: organizerEmailData.body,
        attachments: [{
          filename: 'meeting.ics',
          content: icsContent,
          contentType: 'text/calendar'
        }]
      });

      await EmailLog.updateStatus(organizerEmailLog._id, 'sent');
      console.log(`✅ Organizer confirmation email sent to ${booking.organizerUserId.email}`);
    } catch (error) {
      await EmailLog.updateStatus(organizerEmailLog._id, 'failed', { error: error.message });
      console.error(`❌ Failed to send organizer confirmation email:`, error);
    }

    // Send emails to invitees
    for (const invitee of booking.inviteeUserIds) {
      const inviteeEmailData = {
        bookingId: booking._id,
        to: [invitee.email],
        cc: [],
        subject: `Meeting Invitation: ${booking.title}`,
        body: this.generateInviteeInvitationTemplate(booking, invitee, meetingDate, meetingTime),
        hasIcsAttachment: true
      };

      const inviteeEmailLog = await EmailLog.logEmail(inviteeEmailData);

      try {
        await this.sendEmail({
          to: invitee.email,
          subject: inviteeEmailData.subject,
          html: inviteeEmailData.body,
          attachments: [{
            filename: 'meeting.ics',
            content: icsContent,
            contentType: 'text/calendar'
          }]
        });

        await EmailLog.updateStatus(inviteeEmailLog._id, 'sent');
        console.log(`✅ Invitee email sent to ${invitee.email}`);
      } catch (error) {
        await EmailLog.updateStatus(inviteeEmailLog._id, 'failed', { error: error.message });
        console.error(`❌ Failed to send invitee email to ${invitee.email}:`, error);
      }
    }
  }

  // Send booking cancellation emails
  async sendBookingCancellation(booking) {
    if (!this.transporter) {
      console.log('⚠️  Email service not configured, skipping email');
      return;
    }

    const startTime = getCairoDate(booking.start);
    const endTime = getCairoDate(booking.end);
    
    const meetingDate = startTime.format('dddd, MMMM Do, YYYY');
    const meetingTime = `${startTime.format('HH:mm')} - ${endTime.format('HH:mm')} (${TIMEZONE})`;

    // Generate cancellation ICS (with CANCEL status)
    const calendar = ical({
      domain: process.env.DOMAIN || 'mcsholdings.com',
      name: 'MCS Holdings Meeting',
      timezone: TIMEZONE,
      method: 'CANCEL'
    });

    calendar.createEvent({
      uid: booking._id.toString(),
      start: startTime.toDate(),
      end: endTime.toDate(),
      summary: booking.title,
      status: 'cancelled',
      sequence: 1
    });

    const cancellationICS = calendar.toString();

    // Send to all recipients (organizer + invitees)
    const allRecipients = [booking.organizerUserId, ...booking.inviteeUserIds];

    for (const recipient of allRecipients) {
      const emailData = {
        bookingId: booking._id,
        to: [recipient.email],
        cc: [],
        subject: `Meeting Cancelled: ${booking.title}`,
        body: this.generateCancellationTemplate(booking, recipient, meetingDate, meetingTime),
        hasIcsAttachment: true
      };

      const emailLog = await EmailLog.logEmail(emailData);

      try {
        await this.sendEmail({
          to: recipient.email,
          subject: emailData.subject,
          html: emailData.body,
          attachments: [{
            filename: 'meeting-cancelled.ics',
            content: cancellationICS,
            contentType: 'text/calendar'
          }]
        });

        await EmailLog.updateStatus(emailLog._id, 'sent');
        console.log(`✅ Cancellation email sent to ${recipient.email}`);
      } catch (error) {
        await EmailLog.updateStatus(emailLog._id, 'failed', { error: error.message });
        console.error(`❌ Failed to send cancellation email to ${recipient.email}:`, error);
      }
    }
  }

  // Generate organizer confirmation template
  generateOrganizerConfirmationTemplate(booking, meetingDate, meetingTime) {
    const inviteeList = booking.inviteeUserIds.length > 0 
      ? booking.inviteeUserIds.map(i => `<li>${i.name} (${i.email})</li>`).join('')
      : '<li>No additional invitees</li>';

    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Meeting Confirmed</title>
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
            .content {
                padding: 30px;
            }
            .meeting-card {
                background: #f8f9fa;
                border-left: 4px solid #28a745;
                padding: 20px;
                margin: 20px 0;
                border-radius: 0 8px 8px 0;
            }
            .detail-row {
                margin: 10px 0;
            }
            .detail-label {
                font-weight: 600;
                color: #003B75;
            }
            .invitees {
                background: #e3f2fd;
                border: 1px solid #2196f3;
                border-radius: 8px;
                padding: 15px;
                margin: 20px 0;
            }
            .invitees ul {
                margin: 10px 0;
                padding-left: 20px;
            }
            .footer {
                background: #f8f9fa;
                padding: 20px 30px;
                text-align: center;
                color: #6c757d;
                font-size: 14px;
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
                <div class="meeting-card">
                    <h2 style="margin: 0 0 15px 0; color: #003B75;">${booking.title}</h2>
                    
                    <div class="detail-row">
                        <span class="detail-label">📅 Date:</span> ${meetingDate}
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">⏰ Time:</span> ${meetingTime}
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">🏢 Room:</span> ${booking.roomId.name}
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">📍 Location:</span> ${booking.roomId.location}
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">⏱️ Duration:</span> ${booking.durationMinutes} minutes
                    </div>
                </div>

                <div class="invitees">
                    <h3 style="margin: 0 0 10px 0; color: #003B75;">👥 Invitees:</h3>
                    <ul>${inviteeList}</ul>
                </div>

                <div style="background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 8px; padding: 15px; margin: 20px 0;">
                    <strong>📋 Important:</strong>
                    <ul style="margin: 10px 0 0 20px;">
                        <li>A calendar event (.ics file) is attached to this email</li>
                        <li>Add it to your calendar to get reminders</li>
                        <li>All invitees will receive separate invitations</li>
                    </ul>
                </div>
            </div>

            <div class="footer">
                <p><strong>MCS Holdings Portal</strong></p>
                <p>This is an automated message. Please do not reply to this email.</p>
            </div>
        </div>
    </body>
    </html>
    `;
  }

  // Generate invitee invitation template
  generateInviteeInvitationTemplate(booking, invitee, meetingDate, meetingTime) {
    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Meeting Invitation</title>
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
            .content {
                padding: 30px;
            }
            .meeting-card {
                background: #f0f8ff;
                border-left: 4px solid #2A7DE1;
                padding: 20px;
                margin: 20px 0;
                border-radius: 0 8px 8px 0;
            }
            .detail-row {
                margin: 10px 0;
            }
            .detail-label {
                font-weight: 600;
                color: #003B75;
            }
            .footer {
                background: #f8f9fa;
                padding: 20px 30px;
                text-align: center;
                color: #6c757d;
                font-size: 14px;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>📧 You're Invited!</h1>
                <p>Meeting invitation from ${booking.organizerUserId.name}</p>
            </div>

            <div class="content">
                <p>Hi ${invitee.name},</p>
                <p>You have been invited to attend the following meeting:</p>

                <div class="meeting-card">
                    <h2 style="margin: 0 0 15px 0; color: #003B75;">${booking.title}</h2>
                    
                    <div class="detail-row">
                        <span class="detail-label">📅 Date:</span> ${meetingDate}
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">⏰ Time:</span> ${meetingTime}
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">🏢 Room:</span> ${booking.roomId.name}
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">📍 Location:</span> ${booking.roomId.location}
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">👤 Organizer:</span> ${booking.organizerUserId.name} (${booking.organizerUserId.email})
                    </div>
                </div>

                <div style="background: #e8f4fd; border: 1px solid #bee5eb; border-radius: 8px; padding: 15px; margin: 20px 0;">
                    <strong>📎 Calendar Event:</strong>
                    <ul style="margin: 10px 0 0 20px;">
                        <li>An .ics calendar file is attached to this email</li>
                        <li>Open it to add this meeting to your calendar</li>
                        <li>Contact ${booking.organizerUserId.name} if you cannot attend</li>
                    </ul>
                </div>
            </div>

            <div class="footer">
                <p><strong>MCS Holdings Portal</strong></p>
                <p>This is an automated message. Please do not reply to this email.</p>
                <p>For questions about this meeting, please contact ${booking.organizerUserId.name} at ${booking.organizerUserId.email}</p>
            </div>
        </div>
    </body>
    </html>
    `;
  }

  // Generate cancellation template
  generateCancellationTemplate(booking, recipient, meetingDate, meetingTime) {
    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Meeting Cancelled</title>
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
                background: linear-gradient(135deg, #dc3545 0%, #bd2130 100%);
                color: white;
                padding: 30px;
                text-align: center;
            }
            .header h1 {
                margin: 0;
                font-size: 24px;
                font-weight: 600;
            }
            .content {
                padding: 30px;
            }
            .meeting-card {
                background: #fff5f5;
                border-left: 4px solid #dc3545;
                padding: 20px;
                margin: 20px 0;
                border-radius: 0 8px 8px 0;
            }
            .meeting-title {
                color: #dc3545;
                text-decoration: line-through;
                margin: 0 0 15px 0;
            }
            .detail-row {
                margin: 10px 0;
            }
            .detail-label {
                font-weight: 600;
                color: #dc3545;
            }
            .footer {
                background: #f8f9fa;
                padding: 20px 30px;
                text-align: center;
                color: #6c757d;
                font-size: 14px;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>❌ Meeting Cancelled</h1>
                <p>This meeting has been cancelled by the organizer</p>
            </div>

            <div class="content">
                <p>Hi ${recipient.name},</p>
                <p>The following meeting has been cancelled:</p>

                <div class="meeting-card">
                    <h2 class="meeting-title">${booking.title}</h2>
                    
                    <div class="detail-row">
                        <span class="detail-label">📅 Date:</span> ${meetingDate}
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">⏰ Time:</span> ${meetingTime}
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">🏢 Room:</span> ${booking.roomId.name}
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">👤 Organizer:</span> ${booking.organizerUserId.name} (${booking.organizerUserId.email})
                    </div>
                </div>

                <div style="background: #f8d7da; border: 1px solid #f5c6cb; border-radius: 8px; padding: 15px; margin: 20px 0;">
                    <strong>📎 What to do:</strong>
                    <ul style="margin: 10px 0 0 20px;">
                        <li>The attached .ics file will remove this meeting from your calendar</li>
                        <li>Contact the organizer if you need more information</li>
                        <li>No further action is required</li>
                    </ul>
                </div>
            </div>

            <div class="footer">
                <p><strong>MCS Holdings Portal</strong></p>
                <p>This is an automated message. Please do not reply to this email.</p>
                <p>For questions, contact ${booking.organizerUserId.name} at ${booking.organizerUserId.email}</p>
            </div>
        </div>
    </body>
    </html>
    `;
  }

  // Generic send email method
  async sendEmail({ to, subject, html, attachments = [] }) {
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
      html,
      attachments
    };

    try {
      const info = await this.transporter.sendMail(mailOptions);
      return info;
    } catch (error) {
      console.error(`❌ Failed to send email to ${to}:`, error);
      throw error;
    }
  }
}

module.exports = NewEmailService;
