const cron = require('node-cron');
const crypto = require('crypto');
const BenefitApplication = require('../models/BenefitApplication');
const BenefitFeedback = require('../models/BenefitFeedback');
const emailService = require('./emailService');

class ReminderService {
  constructor() {
    this.scheduledJobs = new Map();
    this.init();
  }

  init() {
    try {
      // Start cleanup job that runs daily at midnight
      cron.schedule('0 0 * * *', async () => {
        try {
          await this.cleanupExpiredReminders();
        } catch (error) {
          console.error('Cleanup job failed:', error);
        }
      });

      // Process pending reminders every hour
      cron.schedule('0 * * * *', async () => {
        try {
          await this.processPendingReminders();
        } catch (error) {
          console.error('Pending reminders processing failed:', error);
        }
      });

      console.log('Reminder service initialized with cleanup and processing jobs');
    } catch (error) {
      console.error('Failed to initialize reminder service:', error);
      console.warn('Reminder service will continue without scheduled jobs');
    }
  }

  /**
   * Schedule a reminder email to be sent at a specific date
   */
  async scheduleReminderEmail(applicationId, email, name, benefitTitle, sendDate) {
    try {
      // Generate a unique job ID
      const jobId = crypto.randomBytes(16).toString('hex');

      // Calculate when to send (in milliseconds from now)
      const delay = sendDate.getTime() - Date.now();
      
      if (delay <= 0) {
        // If the date is in the past, send immediately
        await this.sendReminderEmail(applicationId, email, name, benefitTitle);
        return jobId;
      }

      // Schedule the job
      const timeoutId = setTimeout(async () => {
        await this.sendReminderEmail(applicationId, email, name, benefitTitle);
        this.scheduledJobs.delete(jobId);
      }, delay);

      // Store the job reference
      this.scheduledJobs.set(jobId, {
        timeoutId,
        applicationId,
        email,
        name,
        benefitTitle,
        sendDate,
        status: 'scheduled'
      });

      console.log(`Reminder scheduled for application ${applicationId} to be sent on ${sendDate}`);
      return jobId;
    } catch (error) {
      console.error('Error scheduling reminder email:', error);
      throw error;
    }
  }

  /**
   * Cancel a scheduled reminder
   */
  cancelReminder(jobId) {
    const job = this.scheduledJobs.get(jobId);
    if (job) {
      clearTimeout(job.timeoutId);
      this.scheduledJobs.delete(jobId);
      console.log(`Reminder job ${jobId} cancelled`);
      return true;
    }
    return false;
  }

  /**
   * Send reminder email immediately
   */
  async sendReminderEmail(applicationId, email, name, benefitTitle) {
    try {
      const application = await BenefitApplication.findById(applicationId)
        .populate('benefit', 'title category');

      if (!application) {
        console.error(`Application ${applicationId} not found for reminder`);
        return false;
      }

      // Create feedback record with secure token
      const feedbackRecord = new BenefitFeedback({
        benefitApplication: application._id,
        benefit: application.benefit._id,
        applicant: application.applicant,
        responseMetadata: {
          tokenExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
        }
      });

      const token = feedbackRecord.generateResponseToken();
      await feedbackRecord.save();

      // Create feedback URL
      const feedbackUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/feedback/${token}`;

      // Send email using the emailService template
      const emailData = {
        email,
        name,
        benefitTitle,
        applicationNumber: application.metadata.applicationNumber,
        feedbackUrl,
        companyName: process.env.COMPANY_NAME || 'MCS Holding',
        supportEmail: process.env.SUPPORT_EMAIL || 'support@mcsholding.com'
      };

      const emailResult = await emailService.sendBenefitReminderEmail(emailData);
      const emailSent = !!emailResult;

      if (emailSent) {
        // Update application reminder tracking
        application.reminderTracking.reminderSentAt = new Date();
        await application.save();

        console.log(`Reminder email sent successfully for application ${applicationId}`);
        return true;
      } else {
        throw new Error('Failed to send reminder email');
      }
    } catch (error) {
      console.error('Error sending reminder email:', error);
      return false;
    }
  }

  /**
   * Send manual reminder (for admin use)
   */
  async sendManualReminder(applicationId, adminId, reason = 'Manual reminder') {
    try {
      const application = await BenefitApplication.findById(applicationId)
        .populate('benefit', 'title category')
        .populate('applicant', 'name email');

      if (!application) {
        throw new Error('Application not found');
      }

      const success = await this.sendReminderEmail(
        application._id,
        application.applicationData.personalInfo.email,
        application.applicationData.personalInfo.name,
        application.benefit.title
      );

      if (success) {
        // Add manual reminder record
        application.reminderTracking.manualReminders.push({
          sentBy: adminId,
          reason,
          sentAt: new Date()
        });
        await application.save();
      }

      return success;
    } catch (error) {
      console.error('Error sending manual reminder:', error);
      throw error;
    }
  }

  /**
   * Process pending reminders (backup system for scheduled jobs)
   */
  async processPendingReminders() {
    try {
      const now = new Date();
      const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const eightDaysAgo = new Date(now.getTime() - 8 * 24 * 60 * 60 * 1000);

      // Find applications that should have received reminders but haven't
      const pendingApplications = await BenefitApplication.find({
        'reminderTracking.reminderScheduled': true,
        'reminderTracking.reminderSentAt': null,
        createdAt: {
          $gte: eightDaysAgo,
          $lte: oneWeekAgo
        }
      }).populate('benefit', 'title category');

      console.log(`Processing ${pendingApplications.length} pending reminders`);

      for (const application of pendingApplications) {
        await this.sendReminderEmail(
          application._id,
          application.applicationData.personalInfo.email,
          application.applicationData.personalInfo.name,
          application.benefit.title
        );
      }
    } catch (error) {
      console.error('Error processing pending reminders:', error);
    }
  }

  /**
   * Clean up expired reminder jobs and feedback records
   */
  async cleanupExpiredReminders() {
    try {
      // Clean up expired feedback records
      await BenefitFeedback.cleanupExpired();

      // Clean up old scheduled jobs (older than 30 days)
      const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
      
      for (const [jobId, job] of this.scheduledJobs.entries()) {
        if (job.sendDate.getTime() < thirtyDaysAgo) {
          clearTimeout(job.timeoutId);
          this.scheduledJobs.delete(jobId);
        }
      }

      console.log('Reminder cleanup completed');
    } catch (error) {
      console.error('Error during reminder cleanup:', error);
    }
  }

  /**
   * Get reminder statistics
   */
  async getReminderStatistics(filters = {}) {
    try {
      const { startDate, endDate, benefitId } = filters;
      
      const matchQuery = {
        'reminderTracking.reminderScheduled': true
      };
      
      if (startDate && endDate) {
        matchQuery.createdAt = { $gte: startDate, $lte: endDate };
      }
      
      if (benefitId) {
        matchQuery.benefit = benefitId;
      }

      const stats = await BenefitApplication.aggregate([
        { $match: matchQuery },
        {
          $group: {
            _id: null,
            totalScheduled: { $sum: 1 },
            remindersSent: {
              $sum: {
                $cond: [
                  { $ne: ['$reminderTracking.reminderSentAt', null] },
                  1,
                  0
                ]
              }
            },
            manualReminders: {
              $sum: { $size: '$reminderTracking.manualReminders' }
            },
            avgDaysToReminder: {
              $avg: {
                $cond: [
                  { $ne: ['$reminderTracking.reminderSentAt', null] },
                  {
                    $divide: [
                      { $subtract: ['$reminderTracking.reminderSentAt', '$createdAt'] },
                      86400000 // Convert to days
                    ]
                  },
                  null
                ]
              }
            }
          }
        }
      ]);

      return stats[0] || {
        totalScheduled: 0,
        remindersSent: 0,
        manualReminders: 0,
        avgDaysToReminder: 0
      };
    } catch (error) {
      console.error('Error getting reminder statistics:', error);
      throw error;
    }
  }

  /**
   * Get pending reminders for admin view
   */
  async getPendingReminders(options = {}) {
    const { limit = 20, skip = 0 } = options;
    
    try {
      return await BenefitApplication.find({
        'reminderTracking.reminderScheduled': true,
        'reminderTracking.reminderSentAt': null
      })
      .populate('benefit', 'title category')
      .populate('applicant', 'name profile.department')
      .sort({ createdAt: -1 })
      .limit(limit)
      .skip(skip);
    } catch (error) {
      console.error('Error getting pending reminders:', error);
      throw error;
    }
  }
}

// Create and export singleton instance
const reminderService = new ReminderService();
module.exports = reminderService;
