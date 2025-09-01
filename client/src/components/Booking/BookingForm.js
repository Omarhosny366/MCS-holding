import React, { useState } from 'react';
import AttendeeSearch from './AttendeeSearch';
import './BookingForm.css';

const BookingForm = ({ selectedDate, selectedTimeSlot, selectedRoom, onSubmit, onCancel, isSubmitting }) => {
  const [formData, setFormData] = useState({
    organizerName: '',
    organizerEmail: '',
    organizerPhone: '',
    meetingTitle: '',
    meetingDescription: '',
    attendees: [], // Changed from participants to attendees
    duration: 60, // Default 1 hour
    sendOutlookInvite: true,
    reminderMinutes: 15
  });
  const [errors, setErrors] = useState({});

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));

    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  // Handle attendees change
  const handleAttendeesChange = (newAttendees) => {
    setFormData(prev => ({
      ...prev,
      attendees: newAttendees
    }));
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.organizerName.trim()) {
      newErrors.organizerName = 'Organizer name is required';
    }

    if (!formData.organizerEmail.trim()) {
      newErrors.organizerEmail = 'Email address is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.organizerEmail)) {
      newErrors.organizerEmail = 'Please enter a valid email address';
    }

    if (!formData.organizerPhone.trim()) {
      newErrors.organizerPhone = 'Phone number is required';
    }

    if (!formData.meetingTitle.trim()) {
      newErrors.meetingTitle = 'Meeting title is required';
    }

    if (formData.duration < 15 || formData.duration > 480) {
      newErrors.duration = 'Duration must be between 15 minutes and 8 hours';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (validateForm()) {
      onSubmit(formData);
    }
  };

  const formatTime = (timeSlot) => {
    const [hours, minutes] = timeSlot.split(':');
    const hour12 = parseInt(hours) > 12 ? parseInt(hours) - 12 : parseInt(hours);
    const ampm = parseInt(hours) >= 12 ? 'PM' : 'AM';
    const displayHour = hour12 === 0 ? 12 : hour12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const getEndTime = () => {
    if (!selectedTimeSlot || !formData.duration) return '';
    
    const [hours, minutes] = selectedTimeSlot.split(':');
    const startTime = new Date();
    startTime.setHours(parseInt(hours), parseInt(minutes));
    
    const endTime = new Date(startTime.getTime() + formData.duration * 60000);
    const endHours = endTime.getHours();
    const endMinutes = endTime.getMinutes();
    
    return `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}`;
  };

  return (
    <div className="booking-form">
      <div className="form-header">
        <div className="booking-summary">
          <h3>Booking Details</h3>
          <div className="summary-grid">
            <div className="summary-item">
              <span className="label">Date:</span>
              <span className="value">{selectedDate.toLocaleDateString()}</span>
            </div>
            <div className="summary-item">
              <span className="label">Time:</span>
              <span className="value">{formatTime(selectedTimeSlot)}</span>
            </div>
            <div className="summary-item">
              <span className="label">Room:</span>
              <span className="value">{selectedRoom.name}</span>
            </div>
            <div className="summary-item">
              <span className="label">Location:</span>
              <span className="value">{selectedRoom.location?.fullAddress || selectedRoom.location}</span>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="booking-form-content">
        {/* Organizer Information */}
        <div className="form-section">
          <h4>
            <i className="fas fa-user"></i>
            Organizer Information
          </h4>
          
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="organizerName" className="form-label required">
                Full Name
              </label>
              <input
                type="text"
                id="organizerName"
                name="organizerName"
                value={formData.organizerName}
                onChange={handleInputChange}
                className={`form-control ${errors.organizerName ? 'error' : ''}`}
                placeholder="Enter your full name"
                disabled={isSubmitting}
              />
              {errors.organizerName && (
                <div className="error-message">{errors.organizerName}</div>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="organizerEmail" className="form-label required">
                Email Address
              </label>
              <input
                type="email"
                id="organizerEmail"
                name="organizerEmail"
                value={formData.organizerEmail}
                onChange={handleInputChange}
                className={`form-control ${errors.organizerEmail ? 'error' : ''}`}
                placeholder="Enter your email"
                disabled={isSubmitting}
              />
              {errors.organizerEmail && (
                <div className="error-message">{errors.organizerEmail}</div>
              )}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="organizerPhone" className="form-label required">
              Phone Number
            </label>
            <input
              type="tel"
              id="organizerPhone"
              name="organizerPhone"
              value={formData.organizerPhone}
              onChange={handleInputChange}
              className={`form-control ${errors.organizerPhone ? 'error' : ''}`}
              placeholder="Enter your phone number"
              disabled={isSubmitting}
            />
            {errors.organizerPhone && (
              <div className="error-message">{errors.organizerPhone}</div>
            )}
          </div>
        </div>

        {/* Meeting Details */}
        <div className="form-section">
          <h4>
            <i className="fas fa-calendar-alt"></i>
            Meeting Details
          </h4>

          <div className="form-group">
            <label htmlFor="meetingTitle" className="form-label required">
              Meeting Title
            </label>
            <input
              type="text"
              id="meetingTitle"
              name="meetingTitle"
              value={formData.meetingTitle}
              onChange={handleInputChange}
              className={`form-control ${errors.meetingTitle ? 'error' : ''}`}
              placeholder="Enter meeting title"
              disabled={isSubmitting}
            />
            {errors.meetingTitle && (
              <div className="error-message">{errors.meetingTitle}</div>
            )}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="duration" className="form-label required">
                Duration (minutes)
              </label>
              <select
                id="duration"
                name="duration"
                value={formData.duration}
                onChange={handleInputChange}
                className={`form-control ${errors.duration ? 'error' : ''}`}
                disabled={isSubmitting}
              >
                <option value={30}>30 minutes</option>
                <option value={60}>1 hour</option>
                <option value={90}>1.5 hours</option>
                <option value={120}>2 hours</option>
                <option value={180}>3 hours</option>
                <option value={240}>4 hours</option>
              </select>
              {errors.duration && (
                <div className="error-message">{errors.duration}</div>
              )}
            </div>
            
            <div className="form-group">
              <label className="form-label">End Time</label>
              <div className="time-display">
                {getEndTime() ? formatTime(getEndTime()) : '--:--'}
              </div>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="meetingDescription" className="form-label">
              Meeting Description (Optional)
            </label>
            <textarea
              id="meetingDescription"
              name="meetingDescription"
              value={formData.meetingDescription}
              onChange={handleInputChange}
              className="form-control form-textarea"
              placeholder="Enter meeting agenda or description..."
              rows="3"
              disabled={isSubmitting}
            />
          </div>
        </div>

        {/* Enhanced Attendee Search */}
        <div className="form-section">
          <AttendeeSearch
            selectedAttendees={formData.attendees}
            onAttendeesChange={handleAttendeesChange}
            disabled={isSubmitting}
          />
        </div>

        {/* Outlook Integration */}
        <div className="form-section">
          <h4>
            <i className="fas fa-envelope"></i>
            Calendar Integration
          </h4>

          <div className="checkbox-group">
            <label className="checkbox-label">
              <input
                type="checkbox"
                name="sendOutlookInvite"
                checked={formData.sendOutlookInvite}
                onChange={handleInputChange}
                className="form-checkbox"
                disabled={isSubmitting}
              />
              <span className="checkmark"></span>
              <span className="checkbox-text">
                Send Outlook calendar invite to all attendees
              </span>
            </label>
          </div>

          {formData.sendOutlookInvite && (
            <div className="form-group">
              <label htmlFor="reminderMinutes" className="form-label">
                Reminder (minutes before meeting)
              </label>
              <select
                id="reminderMinutes"
                name="reminderMinutes"
                value={formData.reminderMinutes}
                onChange={handleInputChange}
                className="form-control"
                disabled={isSubmitting}
              >
                <option value={5}>5 minutes</option>
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={60}>1 hour</option>
                <option value={120}>2 hours</option>
              </select>
            </div>
          )}
        </div>

        {/* Form Actions */}
        <div className="form-actions">
          <button
            type="button"
            onClick={onCancel}
            className="btn btn-outline cancel-btn"
            disabled={isSubmitting}
          >
            <i className="fas fa-times"></i>
            Cancel
          </button>
          
          <button
            type="submit"
            className="btn btn-accent submit-btn"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <div className="loading-spinner"></div>
                Booking Room...
              </>
            ) : (
              <>
                <i className="fas fa-calendar-check"></i>
                Confirm Booking
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default BookingForm;
