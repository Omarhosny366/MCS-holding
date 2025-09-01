import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import CalendarPicker from './CalendarPicker';
import './ProgressiveBookingForm.css';
import './EnhancedBookingCards.css';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';

// Utility function to format time in 12-hour format
const formatTime12Hour = (timeString) => {
  if (!timeString) return '';
  
  try {
    // Handle both "HH:mm" and full date-time formats
    let time;
    if (timeString.includes(':') && timeString.length <= 5) {
      // Format: "14:30"
      const [hours, minutes] = timeString.split(':');
      time = new Date();
      time.setHours(parseInt(hours, 10), parseInt(minutes, 10), 0, 0);
    } else {
      // Full date-time format
      time = new Date(timeString);
    }
    
    const options = { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    };
    
    return time.toLocaleTimeString('en-US', options);
  } catch (error) {
    console.warn('Error formatting time:', error);
    return timeString; // Return original if formatting fails
  }
};

const ProgressiveBookingForm = ({ onSuccess, onCancel }) => {
  const { user } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');


  // Step data
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState(null);
  const [bookingDetails, setBookingDetails] = useState({
    title: '',
    description: '',
    durationMinutes: 60,
    inviteeUserIds: []
  });

  // API data
  const [availableRooms, setAvailableRooms] = useState([]);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');

  // Step 1: Date Selection
  const getAvailableDates = () => {
    const dates = [];
    const today = new Date();
    
    // Get next 30 days (excluding weekends)
    for (let i = 0; i < 45; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      
      // Skip weekends
      if (date.getDay() === 0 || date.getDay() === 6) continue;
      
      dates.push(date.toISOString().split('T')[0]);
      
      if (dates.length >= 20) break; // Limit to 20 dates
    }
    
    return dates;
  };

  const handleDateSelect = async (date) => {
    setLoading(true);
    setError('');
    
    try {
      const response = await fetch(`${API_BASE_URL}/progressive-booking/available-rooms?date=${date}`);
      const data = await response.json();
      
      if (data.success) {
        setSelectedDate(date);
        setAvailableRooms(data.data.rooms);
        setCurrentStep(2);
        console.log('Available rooms:', data.data.rooms);
      } else {
        setError(data.message || 'Failed to fetch available rooms');
      }
    } catch (err) {
      setError('Error fetching available rooms: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Room Selection
  const handleRoomSelect = async (room) => {
    setLoading(true);
    setError('');
    
    try {
      const response = await fetch(`${API_BASE_URL}/progressive-booking/available-slots?roomId=${room.id}&date=${selectedDate}`);
      const data = await response.json();
      
      if (data.success) {
        setSelectedRoom(room);
        setAvailableSlots(data.data.slots);
        setCurrentStep(3);
        console.log('Available slots:', data.data.slots);
      } else {
        setError(data.message || 'Failed to fetch available time slots');
      }
    } catch (err) {
      setError('Error fetching time slots: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Time Slot Selection
  const handleTimeSlotSelect = (slot) => {
    setSelectedTimeSlot(slot);
    setCurrentStep(4);
  };

  // User search
  const searchUsers = async (searchTerm) => {
    if (!searchTerm || searchTerm.length < 2) {
      setUsers([]);
      return;
    }
    
    try {
      const response = await fetch(`${API_BASE_URL}/progressive-booking/search-users?q=${encodeURIComponent(searchTerm)}&limit=10`);
      const data = await response.json();
      
      if (data.success) {
        setUsers(data.data.invitees);
      }
    } catch (err) {
      console.error('Error searching users:', err);
    }
  };

  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      searchUsers(userSearch);
    }, 300);
    
    return () => clearTimeout(debounceTimer);
  }, [userSearch]);

  const handleUserSelect = (selectedUser) => {
    const isAlreadySelected = bookingDetails.inviteeUserIds.some(id => id === selectedUser.id);
    
    if (!isAlreadySelected) {
      setBookingDetails(prev => ({
        ...prev,
        inviteeUserIds: [...prev.inviteeUserIds, selectedUser.id]
      }));
      
      // Add to users list if not already there
      const userExists = users.some(u => u.id === selectedUser.id);
      if (!userExists) {
        setUsers(prev => [...prev, selectedUser]);
      }
    }
    
    setUserSearch('');
  };

  const handleUserRemove = (userId) => {
    setBookingDetails(prev => ({
      ...prev,
      inviteeUserIds: prev.inviteeUserIds.filter(id => id !== userId)
    }));
  };

  // Step 4: Booking Details and Confirmation
  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    if (!bookingDetails.title.trim()) {
      setError('Meeting title is required');
      setLoading(false);
      return;
    }

    try {
      const bookingData = {
        roomId: selectedRoom.id,
        date: selectedDate,
        timeSlot: selectedTimeSlot.time,
        durationMinutes: bookingDetails.durationMinutes,
        title: bookingDetails.title,
        description: bookingDetails.description,
        organizerUserId: user?.id || user?._id,
        inviteeUserIds: bookingDetails.inviteeUserIds
      };

      console.log('Creating booking:', bookingData);

      const response = await fetch(`${API_BASE_URL}/progressive-booking/create-booking`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(bookingData)
      });

      const data = await response.json();

      if (data.success) {
        console.log('Booking created successfully:', data.data.booking);
        if (onSuccess) {
          onSuccess(data.data.booking);
        }
      } else {
        setError(data.message || 'Failed to create booking');
      }
    } catch (err) {
      setError('Error creating booking: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getSelectedUsers = () => {
    return users.filter(user => bookingDetails.inviteeUserIds.includes(user.id));
  };

  const renderStepIndicator = () => (
    <div className="step-indicator">
      {[1, 2, 3, 4].map(step => (
        <div key={step} className={`step ${step <= currentStep ? 'active' : ''}`}>
          <div className="step-number">{step}</div>
          <div className="step-title">
            {step === 1 && 'Select Date'}
            {step === 2 && 'Choose Room'}
            {step === 3 && 'Pick Time'}
            {step === 4 && 'Book Meeting'}
          </div>
        </div>
      ))}
    </div>
  );

  const renderStep1 = () => (
    <div className="step-content">
      <h3 className="step-title">📅 Select Meeting Date</h3>
      <CalendarPicker
        selectedDate={selectedDate}
        onDateSelect={handleDateSelect}
        availableDates={getAvailableDates()}
      />
    </div>
  );

  const renderStep2 = () => (
    <div className="step-content">
      <h3 className="step-title">🏢 Select Meeting Room</h3>
      <p className="step-subtitle">Available rooms for {formatDate(selectedDate)}</p>
      
      <div className="rooms-grid compact">
        {availableRooms.map(room => {
          const isSelected = selectedRoom?.id === room.id;
          return (
            <div
              key={room.id}
              className={`room-card compact ${room.available ? 'available' : 'unavailable'} ${isSelected ? 'selected' : ''}`}
              onClick={() => room.available && handleRoomSelect(room)}
            >
              <div className="room-header">
                <div className="room-info">
                  <h4>{room.name}</h4>
                  <span className="room-location">📍 {room.location.building} - {room.location.floor}</span>
                </div>
                <div className="room-capacity">
                  <span className="capacity-number">{room.capacity}</span>
                  <span className="capacity-label">people</span>
                </div>
              </div>
              
              <div className="room-details">
                {room.amenities.length > 0 && (
                  <div className="amenities-compact">
                    {room.amenities.slice(0, 3).map((amenity, index) => (
                      <span key={index} className="amenity-tag">{amenity}</span>
                    ))}
                    {room.amenities.length > 3 && (
                      <span className="amenity-tag more">+{room.amenities.length - 3}</span>
                    )}
                  </div>
                )}
                
                <div className="room-stats compact">
                  <span className="stat-item">
                    <span className="stat-value">{room.utilizationPercentage}%</span>
                    <span className="stat-label">used</span>
                  </span>
                  <span className="stat-item">
                    <span className="stat-value">{room.bookingCount}</span>
                    <span className="stat-label">bookings</span>
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      
      <button className="back-button compact" onClick={() => setCurrentStep(1)}>
        ← Back to Calendar
      </button>
    </div>
  );

  const renderStep3 = () => (
    <div className="step-content">
      <h3 className="step-title">🕐 Choose Time & Duration</h3>
      <div className="selection-summary">
        <span className="summary-item">
          <strong>📅 {formatDate(selectedDate)}</strong>
        </span>
        <span className="summary-divider">•</span>
        <span className="summary-item">
          <strong>🏢 {selectedRoom.name}</strong>
        </span>
      </div>
      
      <div className="time-slots-grid compact">
        {availableSlots.filter(slot => slot.available).map(slot => {
          const isSelected = selectedTimeSlot?.time === slot.time;
          return (
            <button
              key={slot.time}
              className={`time-slot-card compact ${isSelected ? 'selected' : ''}`}
              onClick={() => handleTimeSlotSelect(slot)}
            >
              <div className="time-display time-format-12h">
                <span className="time-part">{formatTime12Hour(slot.time)}</span>
              </div>
              <div className="duration-options compact">
                {slot.availableDurations.map(duration => (
                  <span key={duration} className="duration-badge compact">
                    {duration}min
                  </span>
                ))}
              </div>
            </button>
          );
        })}
      </div>
      
      <button className="back-button compact" onClick={() => setCurrentStep(2)}>
        ← Back to Rooms
      </button>
    </div>
  );

  const renderStep4 = () => (
    <div className="step-content">
      <h3 className="step-title">📝 Complete Your Booking</h3>
      
      <div className="booking-summary compact">
        <div className="summary-header">
          <h4>📋 Booking Summary</h4>
        </div>
        <div className="summary-grid">
          <div className="summary-item">
            <span className="label">Room</span>
            <span className="value">{selectedRoom.name}</span>
          </div>
          <div className="summary-item">
            <span className="label">Date</span>
            <span className="value">{formatDate(selectedDate)}</span>
          </div>
          <div className="summary-item">
            <span className="label">Time</span>
            <span className="value">{formatTime12Hour(selectedTimeSlot.time)}</span>
          </div>
          <div className="summary-item">
            <span className="label">Location</span>
            <span className="value">{selectedRoom.location.building} - {selectedRoom.location.floor}</span>
          </div>
        </div>
      </div>

      <form onSubmit={handleBookingSubmit} className="booking-form compact">
        <div className="form-row">
          <div className="form-group compact">
            <label>Meeting Title *</label>
            <input
              type="text"
              value={bookingDetails.title}
              onChange={(e) => setBookingDetails(prev => ({ ...prev, title: e.target.value }))}
              placeholder="Enter meeting title"
              required
            />
          </div>

          <div className="form-group compact">
            <label>Duration</label>
            <select
              value={bookingDetails.durationMinutes}
              onChange={(e) => setBookingDetails(prev => ({ ...prev, durationMinutes: parseInt(e.target.value) }))}
            >
              {selectedTimeSlot.availableDurations.map(duration => (
                <option key={duration} value={duration}>
                  {duration}min ({Math.floor(duration / 60)}h {duration % 60}m)
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-group compact">
          <label>Description (Optional)</label>
          <textarea
            value={bookingDetails.description}
            onChange={(e) => setBookingDetails(prev => ({ ...prev, description: e.target.value }))}
            placeholder="Add meeting agenda or notes..."
            rows="2"
          />
        </div>

        <div className="form-group search-group compact">
          <label>Invite Attendees (Optional)</label>
          <input
            type="text"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="Search by name or email..."
          />
          
          {userSearch && (
            <div className="user-search-results compact">
              {users.filter(u => !bookingDetails.inviteeUserIds.includes(u.id)).length > 0 ? (
                users.filter(u => !bookingDetails.inviteeUserIds.includes(u.id)).map(user => (
                  <div
                    key={user.id}
                    className="user-result compact"
                    onClick={() => handleUserSelect(user)}
                  >
                    <span>{user.name}</span>
                    <small>{user.email}</small>
                  </div>
                ))
              ) : (
                <div className="no-results compact">
                  <span>No users found matching "{userSearch}"</span>
                </div>
              )}
            </div>
          )}
          
          {getSelectedUsers().length > 0 && (
            <div className="selected-users compact">
              <div className="attendees-header">
                <span className="attendees-count">
                  {getSelectedUsers().length} attendee{getSelectedUsers().length > 1 ? 's' : ''} selected
                </span>
              </div>
              <div className="attendees-list">
                {getSelectedUsers().map(user => (
                  <div key={user.id} className="selected-user compact">
                    <span className="user-info">
                      <strong>{user.name}</strong>
                      <small>{user.email}</small>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleUserRemove(user.id)}
                      className="remove-user compact"
                      title="Remove attendee"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="form-actions compact">
          <button type="button" className="back-button compact" onClick={() => setCurrentStep(3)}>
            ← Back
          </button>
          <button type="submit" className="create-button compact" disabled={loading}>
            {loading ? (
              <>
                <span className="loading-spinner"></span>
                Creating Meeting...
              </>
            ) : (
              <>
                <span className="button-icon">✅</span>
                Book Meeting
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );

  return (
    <div className="progressive-booking-form">
      <div className="form-header">
        <h2>📅 Book Meeting Room</h2>
        {renderStepIndicator()}
      </div>

      {error && (
        <div className="error-message">
          ❌ {error}
        </div>
      )}

      {loading && (
        <div className="loading-overlay">
          <div className="spinner"></div>
          <p>Loading...</p>
        </div>
      )}

      <div className="form-body">
        {currentStep === 1 && renderStep1()}
        {currentStep === 2 && renderStep2()}
        {currentStep === 3 && renderStep3()}
        {currentStep === 4 && renderStep4()}
      </div>

      {onCancel && (
        <div className="form-footer">
          <button onClick={onCancel} className="cancel-button">
            Cancel
          </button>
        </div>
      )}
    </div>
  );
};

export default ProgressiveBookingForm;
