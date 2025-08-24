// Date utility functions for consistent formatting across the app

/**
 * Format a date to show relative time (e.g., "5 minutes ago", "2 hours ago")
 * @param {string|Date} date - The date to format
 * @param {Date} now - Current time (optional, defaults to new Date())
 * @returns {string} - Formatted relative time string
 */
export const formatTimeAgo = (date, now = new Date()) => {
  const targetDate = new Date(date);
  const diffInMs = now - targetDate;
  const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
  const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
  const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));
  const diffInWeeks = Math.floor(diffInDays / 7);
  const diffInMonths = Math.floor(diffInDays / 30);

  // Handle future dates
  if (diffInMs < 0) {
    return 'Just now';
  }

  // Less than a minute
  if (diffInMinutes < 1) {
    return 'Just now';
  }

  // Less than an hour
  if (diffInMinutes < 60) {
    return `${diffInMinutes} minute${diffInMinutes !== 1 ? 's' : ''} ago`;
  }

  // Less than a day
  if (diffInHours < 24) {
    return `${diffInHours} hour${diffInHours !== 1 ? 's' : ''} ago`;
  }

  // Less than a week
  if (diffInDays < 7) {
    return `${diffInDays} day${diffInDays !== 1 ? 's' : ''} ago`;
  }

  // Less than a month
  if (diffInWeeks < 4) {
    return `${diffInWeeks} week${diffInWeeks !== 1 ? 's' : ''} ago`;
  }

  // Less than a year
  if (diffInMonths < 12) {
    return `${diffInMonths} month${diffInMonths !== 1 ? 's' : ''} ago`;
  }

  // Format as full date for very old items
  return targetDate.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

/**
 * Format date for display in a consistent manner
 * @param {string|Date} date - The date to format
 * @param {Object} options - Formatting options
 * @returns {string} - Formatted date string
 */
export const formatDate = (date, options = {}) => {
  const targetDate = new Date(date);
  
  const defaultOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    ...options
  };

  return targetDate.toLocaleDateString('en-US', defaultOptions);
};

/**
 * Check if a date is today
 * @param {string|Date} date - The date to check
 * @returns {boolean} - True if the date is today
 */
export const isToday = (date) => {
  const today = new Date();
  const targetDate = new Date(date);
  
  return today.toDateString() === targetDate.toDateString();
};

/**
 * Check if a date is yesterday
 * @param {string|Date} date - The date to check
 * @returns {boolean} - True if the date is yesterday
 */
export const isYesterday = (date) => {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const targetDate = new Date(date);
  
  return yesterday.toDateString() === targetDate.toDateString();
};

/**
 * Get business days between two dates
 * @param {Date} startDate - Start date
 * @param {Date} endDate - End date
 * @returns {number} - Number of business days
 */
export const getBusinessDays = (startDate, endDate) => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  let businessDays = 0;
  
  const currentDate = new Date(start);
  while (currentDate <= end) {
    const dayOfWeek = currentDate.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) { // Not Sunday (0) or Saturday (6)
      businessDays++;
    }
    currentDate.setDate(currentDate.getDate() + 1);
  }
  
  return businessDays;
};

/**
 * Generate time slots for a given date
 * @param {Date} date - The date to generate slots for
 * @param {number} startHour - Start hour (24-hour format)
 * @param {number} endHour - End hour (24-hour format)
 * @param {number} intervalMinutes - Interval between slots in minutes
 * @returns {Array} - Array of time slot objects
 */
export const generateTimeSlots = (date, startHour = 9, endHour = 17, intervalMinutes = 30) => {
  const slots = [];
  const baseDate = new Date(date);
  baseDate.setHours(startHour, 0, 0, 0);
  
  while (baseDate.getHours() < endHour) {
    const slotTime = new Date(baseDate);
    slots.push({
      time: slotTime,
      label: slotTime.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      }),
      value: slotTime.toISOString()
    });
    
    baseDate.setMinutes(baseDate.getMinutes() + intervalMinutes);
  }
  
  return slots;
};

/**
 * Check if a time slot is valid (not in the past)
 * @param {string|Date} slotTime - The time slot to check
 * @returns {boolean} - True if the slot is valid
 */
export const isValidTimeSlot = (slotTime) => {
  const now = new Date();
  const slot = new Date(slotTime);
  return slot > now;
};

export default {
  formatTimeAgo,
  formatDate,
  isToday,
  isYesterday,
  getBusinessDays,
  generateTimeSlots,
  isValidTimeSlot
};