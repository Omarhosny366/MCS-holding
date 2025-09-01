import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import UserSearchSelector from './UserSearchSelector';
import './BookingForm.css';

const NewBookingForm = ({ 
  selectedDate, 
  selectedTimeSlot, 
  selectedRoom, 
  selectedDuration,
  onSubmit, 
  onCancel, 
  isSubmitting 
}) => {
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    title: '',
  });
  const [selectedInvitees, setSelectedInvitees] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitState, setSubmitState] = useState('idle'); // idle, loading, success, error
  const [submitMessage, setSubmitMessage] = useState('');

  const handleInviteesChange = (newInvitees) => {
    setSelectedInvitees(newInvitees);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.title.trim()) {
      newErrors.title = 'Meeting title is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      setSubmitState('error');
      setSubmitMessage('Please fix the form errors before submitting.');
      setTimeout(() => {
        setSubmitState('idle');
        setSubmitMessage('');
      }, 3000);
      return;
    }

    const inviteeUserIds = selectedInvitees.map(invitee => invitee.id);
    
    const bookingData = {
      roomId: selectedRoom.id,
      title: formData.title,
      organizerUserId: user?.id || user?._id,
      inviteeUserIds: inviteeUserIds,
      start: getStartDateTime(),
      durationMinutes: selectedDuration
    };

    try {
      setSubmitState('loading');
      setSubmitMessage('Creating your meeting...');
      
      await onSubmit(bookingData);
      
      setSubmitState('success');
      setSubmitMessage('Meeting created successfully! 🎉');
      
      // Reset after success
      setTimeout(() => {
        setSubmitState('idle');
        setSubmitMessage('');
      }, 2000);
      
    } catch (error) {
      console.error('Error submitting booking:', error);
      setSubmitState('error');
      setSubmitMessage(error.message || 'Failed to create meeting. Please try again.');
      
      // Reset error state after 5 seconds
      setTimeout(() => {
        setSubmitState('idle');
        setSubmitMessage('');
      }, 5000);
    }
  };

  const getStartDateTime = () => {
    if (!selectedDate || !selectedTimeSlot) return null;
    
    const [hours, minutes] = selectedTimeSlot.split(':');
    const startDateTime = new Date(selectedDate);
    startDateTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);
    
    // Convert to Cairo timezone ISO string
    return startDateTime.toISOString();
  };

  const getEndDateTime = () => {
    if (!selectedDate || !selectedTimeSlot || !selectedDuration) return null;
    
    const startDateTime = new Date(getStartDateTime());
    const endDateTime = new Date(startDateTime.getTime() + selectedDuration * 60000);
    return endDateTime;
  };

  const formatTime = (timeSlot) => {
    const [hours, minutes] = timeSlot.split(':');
    const hour24 = parseInt(hours);
    let hour12 = hour24 > 12 ? hour24 - 12 : hour24;
    if (hour12 === 0) hour12 = 12; // Handle midnight and noon
    const ampm = hour24 >= 12 ? 'PM' : 'AM';
    return `${hour12}:${minutes} ${ampm}`;
  };

  const formatDuration = (minutes) => {
    if (minutes < 60) {
      return `${minutes} minutes`;
    } else {
      const hours = Math.floor(minutes / 60);
      const remainingMinutes = minutes % 60;
      if (remainingMinutes === 0) {
        return `${hours} hour${hours > 1 ? 's' : ''}`;
      } else {
        return `${hours}h ${remainingMinutes}m`;
      }
    }
  };

  const endDateTime = getEndDateTime();

  return (
    <div className="booking-form-container">
      <div className="booking-form-header">
        <h2>Confirm Your Booking</h2>
        <p>Please review the details and provide meeting information</p>
      </div>

      {/* Booking Summary */}
      <div className="booking-summary">
        <h3>Booking Summary</h3>
        <div className="summary-grid">
          <div className="summary-item">
            <i className="fas fa-calendar-day"></i>
            <div>
              <label>Date</label>
              <span>{selectedDate?.toLocaleDateString()}</span>
            </div>
          </div>
          
          <div className="summary-item">
            <i className="fas fa-clock"></i>
            <div>
              <label>Time</label>
              <span>
                {formatTime(selectedTimeSlot)} 
                {endDateTime && ` - ${formatTime(endDateTime.toTimeString().slice(0, 5))}`}
              </span>
            </div>
          </div>
          
          <div className="summary-item">
            <i className="fas fa-hourglass-half"></i>
            <div>
              <label>Duration</label>
              <span>{formatDuration(selectedDuration)}</span>
            </div>
          </div>
          
          <div className="summary-item">
            <i className="fas fa-door-open"></i>
            <div>
              <label>Room</label>
              <span>{selectedRoom?.name}</span>
            </div>
          </div>
          
          <div className="summary-item">
            <i className="fas fa-map-marker-alt"></i>
            <div>
              <label>Location</label>
              <span>{selectedRoom?.location?.fullAddress || selectedRoom?.location}</span>
            </div>
          </div>
          
          <div className="summary-item">
            <i className="fas fa-users"></i>
            <div>
              <label>Capacity</label>
              <span>{selectedRoom?.capacity} people</span>
            </div>
          </div>
        </div>
      </div>

      {/* Meeting Details Form */}
      <form onSubmit={handleSubmit} className="booking-form">
        <div className="form-section">
          <h3>Meeting Details</h3>
          
          <div className="form-group">
            <label htmlFor="title" className="form-label required">
              Meeting Title
            </label>
            <input
              type="text"
              id="title"
              name="title"
              value={formData.title}
              onChange={handleInputChange}
              className={`form-input ${errors.title ? 'error' : ''}`}
              placeholder="Enter meeting title (e.g., Team Standup, Client Review)"
              maxLength={200}
              required
            />
            {errors.title && <span className="error-message">{errors.title}</span>}
          </div>

          <UserSearchSelector
            selectedUsers={selectedInvitees}
            onUsersChange={handleInviteesChange}
            maxUsers={20}
          />

          <div className="organizer-info">
            <h4>Organizer</h4>
            <div className="organizer-details">
              <i className="fas fa-user"></i>
              <span>{user?.name || 'Current User'}</span>
              <i className="fas fa-envelope"></i>
              <span>{user?.email || 'user@example.com'}</span>
            </div>
          </div>
        </div>

        {/* Status Message */}
        {submitMessage && (
          <div className={`submit-message ${submitState}`}>
            <div className="message-content">
              {submitState === 'loading' && <i className="fas fa-spinner fa-spin"></i>}
              {submitState === 'success' && <i className="fas fa-check-circle"></i>}
              {submitState === 'error' && <i className="fas fa-exclamation-triangle"></i>}
              <span>{submitMessage}</span>
            </div>
          </div>
        )}

        <div className="form-actions">
          <button
            type="button"
            onClick={onCancel}
            className="btn btn-secondary"
            disabled={isSubmitting || submitState === 'loading'}
          >
            <i className="fas fa-times"></i>
            Cancel
          </button>
          <button
            type="submit"
            className={`btn btn-primary btn-large ${
              submitState === 'loading' ? 'btn-loading' : ''
            } ${
              submitState === 'success' ? 'btn-success-state' : ''
            } ${
              submitState === 'error' ? 'btn-error-state' : ''
            }`}
            disabled={isSubmitting || submitState === 'loading'}
          >
            {submitState === 'loading' ? (
              'Creating Booking...'
            ) : submitState === 'success' ? (
              <>
                <i className="fas fa-check"></i>
                Success!
              </>
            ) : submitState === 'error' ? (
              <>
                <i className="fas fa-exclamation-triangle"></i>
                Try Again
              </>
            ) : (
              <>
                <i className="fas fa-calendar-plus"></i>
                Confirm Booking
              </>
            )}
          </button>
        </div>
      </form>

      <div className="booking-notes">
        <div className="note-item">
          <i className="fas fa-info-circle"></i>
          <span>Calendar invitations will be sent automatically to all attendees</span>
        </div>
        <div className="note-item">
          <i className="fas fa-clock"></i>
          <span>Please arrive 5 minutes before your scheduled time</span>
        </div>
        <div className="note-item">
          <i className="fas fa-envelope"></i>
          <span>You'll receive a confirmation email with meeting details</span>
        </div>
      </div>
    </div>
  );
};

export default NewBookingForm;
