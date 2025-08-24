const Notification = require('../models/Notification');
const User = require('../models/User');
const emailService = require('./emailService');

class NotificationService {
  // Create booking notification
  async createBookingNotification(booking, type = 'created') {
    try {
      const recipients = [];
      
      // Add organizer
      if (booking.bookingDetails?.organizer?.email) {
        const organizer = await User.findOne({ email: booking.bookingDetails.organizer.email });
        if (organizer) {
          recipients.push(organizer);
        }
      }

      // Create notifications for each recipient
      const notifications = await Promise.all(
        recipients.map(async (user) => {
          const title = type === 'created' ? 'Booking Confirmed' : 'Booking Updated';
          const message = type === 'created' 
            ? `Your meeting room booking for "${booking.bookingDetails.title}" has been confirmed for ${new Date(booking.timeSlot.startTime).toLocaleString()}.`
            : `Your meeting room booking for "${booking.bookingDetails.title}" has been updated.`;

          const notification = await Notification.createBookingNotification({
            _id: booking._id,
            title: booking.bookingDetails.title,
            startTime: booking.timeSlot.startTime
          }, user._id, booking.bookedBy || user._id);

          // Send email notification
          try {
            await emailService.sendNotificationEmail(user, notification);
            await notification.markEmailAsSent();
            console.log(`✅ Booking notification email sent to ${user.email}`);
          } catch (error) {
            console.error(`❌ Failed to send booking notification email to ${user.email}:`, error);
          }

          return notification;
        })
      );

      console.log(`✅ Created ${notifications.length} booking notifications`);
      return notifications;
    } catch (error) {
      console.error('❌ Error creating booking notifications:', error);
      throw error;
    }
  }

  // Create announcement notification
  async createAnnouncementNotification(announcement, sendEmail = false) {
    try {
      let recipients = [];
      
      // Determine recipients based on target audience
      if (announcement.targetAudience?.allUsers) {
        recipients = await User.find({ isActive: true });
      } else {
        // Add logic for specific departments, roles, etc.
        if (announcement.targetAudience?.departments?.length > 0) {
          recipients = await User.find({
            isActive: true,
            'profile.department': { $in: announcement.targetAudience.departments }
          });
        } else {
          recipients = await User.find({ isActive: true });
        }
      }

      // Create individual notifications for each user
      const notifications = await Promise.all(
        recipients.map(async (user) => {
          const notification = await Notification.createAnnouncementNotification({
            _id: announcement._id,
            title: announcement.title,
            priority: announcement.priority
          }, user._id, announcement.author);

          // Send email if enabled
          if (sendEmail) {
            try {
              await emailService.sendNotificationEmail(user, notification);
              await notification.markEmailAsSent();
            } catch (error) {
              console.error(`❌ Failed to send announcement notification email to ${user.email}:`, error);
            }
          }

          return notification;
        })
      );

      console.log(`✅ Created ${notifications.length} announcement notifications (Email: ${sendEmail ? 'Yes' : 'No'})`);
      return notifications;
    } catch (error) {
      console.error('❌ Error creating announcement notifications:', error);
      throw error;
    }
  }

  // Create system notification
  async createSystemNotification(data) {
    try {
      let recipients = [];
      
      if (data.recipientId) {
        // Single recipient
        const user = await User.findById(data.recipientId);
        if (user) recipients = [user];
      } else if (data.broadcast) {
        // Broadcast to all users
        recipients = await User.find({ isActive: true });
      }

      const notifications = await Promise.all(
        recipients.map(async (user) => {
          const notification = await Notification.create({
            recipient: user._id,
            type: data.type || 'system',
            title: data.title,
            message: data.message,
            metadata: {
              icon: data.icon || 'fas fa-info-circle',
              color: data.color || 'primary',
              priority: data.priority || 'normal'
            },
            emailNotification: { enabled: data.sendEmail || false },
            expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
            createdBy: data.createdBy
          });

          // Send email if enabled
          if (data.sendEmail) {
            try {
              await emailService.sendNotificationEmail(user, notification);
              await notification.markEmailAsSent();
            } catch (error) {
              console.error(`❌ Failed to send system notification email to ${user.email}:`, error);
            }
          }

          return notification;
        })
      );

      console.log(`✅ Created ${notifications.length} system notifications`);
      return notifications;
    } catch (error) {
      console.error('❌ Error creating system notifications:', error);
      throw error;
    }
  }

  // Create benefit notification
  async createBenefitNotification(benefitApplication, type = 'submitted') {
    try {
      const user = await User.findById(benefitApplication.user);
      if (!user) return null;

      const titleMap = {
        submitted: 'Benefit Application Submitted',
        approved: 'Benefit Application Approved',
        rejected: 'Benefit Application Rejected',
        pending: 'Benefit Application Under Review'
      };

      const messageMap = {
        submitted: `Your application for "${benefitApplication.benefit?.title || 'benefit'}" has been submitted and is under review.`,
        approved: `Congratulations! Your application for "${benefitApplication.benefit?.title || 'benefit'}" has been approved.`,
        rejected: `Your application for "${benefitApplication.benefit?.title || 'benefit'}" has been rejected. Please contact HR for more information.`,
        pending: `Your application for "${benefitApplication.benefit?.title || 'benefit'}" is currently under review.`
      };

      const notification = await Notification.create({
        recipient: user._id,
        type: 'benefit',
        title: titleMap[type] || 'Benefit Update',
        message: messageMap[type] || 'Your benefit application has been updated.',
        relatedEntity: {
          entityType: 'benefit',
          entityId: benefitApplication._id
        },
        metadata: {
          icon: 'fas fa-file-alt',
          color: type === 'approved' ? 'success' : type === 'rejected' ? 'danger' : 'info',
          priority: type === 'approved' || type === 'rejected' ? 'high' : 'normal'
        },
        emailNotification: { enabled: true },
        createdBy: benefitApplication.reviewedBy || user._id
      });

      // Send email notification
      try {
        await emailService.sendNotificationEmail(user, notification);
        await notification.markEmailAsSent();
        console.log(`✅ Benefit notification email sent to ${user.email}`);
      } catch (error) {
        console.error(`❌ Failed to send benefit notification email to ${user.email}:`, error);
      }

      console.log(`✅ Created benefit notification: ${type}`);
      return notification;
    } catch (error) {
      console.error('❌ Error creating benefit notification:', error);
      throw error;
    }
  }

  // Clean up expired notifications
  async cleanupExpiredNotifications() {
    try {
      const result = await Notification.deleteMany({
        expiresAt: { $lte: new Date() }
      });
      
      if (result.deletedCount > 0) {
        console.log(`🧹 Cleaned up ${result.deletedCount} expired notifications`);
      }
      
      return result;
    } catch (error) {
      console.error('❌ Error cleaning up expired notifications:', error);
      throw error;
    }
  }

  // Get notification statistics
  async getNotificationStats(userId = null) {
    try {
      const query = userId ? { recipient: userId } : {};
      
      const [total, unread, byType] = await Promise.all([
        Notification.countDocuments(query),
        Notification.countDocuments({ ...query, isRead: false }),
        Notification.aggregate([
          { $match: query },
          { $group: { _id: '$type', count: { $sum: 1 } } },
          { $sort: { count: -1 } }
        ])
      ]);

      return {
        total,
        unread,
        read: total - unread,
        byType: byType.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {})
      };
    } catch (error) {
      console.error('❌ Error getting notification stats:', error);
      throw error;
    }
  }
}

// Export singleton instance
const notificationService = new NotificationService();
module.exports = notificationService;