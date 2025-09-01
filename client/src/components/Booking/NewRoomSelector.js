import React, { useState, useEffect } from 'react';
import './RoomSelector.css';

const NewRoomSelector = ({ 
  selectedDate,
  selectedTimeSlot,
  selectedRoom, 
  selectedDuration,
  onRoomSelect,
  onDurationSelect 
}) => {
  const [availableRooms, setAvailableRooms] = useState([]);
  const [availableDurations, setAvailableDurations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingDurations, setLoadingDurations] = useState(false);

  // Load all rooms when component mounts (temporary - until room availability API is fixed)
  useEffect(() => {
    loadAvailableRooms();
  }, []);

  // Load available durations when room is selected
  useEffect(() => {
    if (selectedRoom && selectedDate && selectedTimeSlot) {
      loadAvailableDurations();
    } else {
      setAvailableDurations([]);
    }
  }, [selectedRoom, selectedDate, selectedTimeSlot]);

  const loadAvailableRooms = async () => {
    try {
      setLoading(true);
      console.log(`🔍 Loading all rooms (availability checking temporarily disabled)...`);
      
      const response = await fetch('/api/rooms');
      const result = await response.json();
      
      if (result.success) {
        console.log(`✅ Loaded ${result.data.length} rooms`);
        setAvailableRooms(result.data);
      } else {
        console.error('Failed to load rooms:', result.message);
        setAvailableRooms([]);
      }
    } catch (error) {
      console.error('Error loading rooms:', error);
      setAvailableRooms([]);
    } finally {
      setLoading(false);
    }
  };

  const loadAvailableDurations = async () => {
    try {
      setLoadingDurations(true);
      
      // Create ISO datetime string for the selected date and time
      const [hours, minutes] = selectedTimeSlot.split(':');
      const startDateTime = new Date(selectedDate);
      startDateTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);
      
      // Convert to Cairo timezone (UTC+2, but handle DST if needed)
      // For simplicity, we'll add +02:00 offset
      const isoString = startDateTime.toISOString().replace('Z', '+02:00');
      
      const response = await fetch(
        `/api/availability/durations?roomId=${selectedRoom.id}&start=${encodeURIComponent(isoString)}`
      );
      const result = await response.json();
      
      if (result.success) {
        setAvailableDurations(result.data.allowedDurations);
      } else {
        console.error('Failed to load available durations:', result.message);
        setAvailableDurations([]);
      }
    } catch (error) {
      console.error('Error loading available durations:', error);
      setAvailableDurations([]);
    } finally {
      setLoadingDurations(false);
    }
  };

  const handleRoomClick = (room) => {
    onRoomSelect(room);
    // Reset duration selection when room changes
    onDurationSelect(null);
  };

  const handleDurationClick = (duration) => {
    onDurationSelect(duration);
  };

  const formatDuration = (minutes) => {
    if (minutes < 60) {
      return `${minutes} min`;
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

  const isSelectionDisabled = !selectedDate || !selectedTimeSlot;

  if (loading) {
    return (
      <div className="room-selector-container">
        <div className="room-selector-header">
          <div className="skeleton skeleton-text skeleton-title"></div>
          <div className="skeleton skeleton-text skeleton-subtitle"></div>
        </div>
        <div className="room-grid">
          {[1, 2, 3].map((i) => (
            <div key={i} className="room-card skeleton-card">
              <div className="skeleton skeleton-room-header">
                <div className="skeleton skeleton-text skeleton-room-name"></div>
                <div className="skeleton skeleton-text skeleton-capacity"></div>
              </div>
              <div className="skeleton skeleton-text skeleton-location"></div>
            </div>
          ))}
        </div>
        <div className="loading-message">
          <i className="fas fa-spinner fa-spin"></i>
          <span>Loading meeting rooms...</span>
        </div>
      </div>
    );
  }

  if (isSelectionDisabled) {
    return (
      <div className="room-selector-container">
        <div className="room-selector-placeholder">
          <div className="placeholder-icon">
            <i className="fas fa-door-closed"></i>
          </div>
          <h3>Select Date & Time First</h3>
          <p>Please choose a date and time slot to see available rooms</p>
        </div>
      </div>
    );
  }

  if (availableRooms.length === 0 && !loading && selectedDate && selectedTimeSlot) {
    return (
      <div className="room-selector-container">
        <div className="room-selector-placeholder">
          <div className="placeholder-icon">
            <i className="fas fa-calendar-times"></i>
          </div>
          <h3>No Available Rooms</h3>
          <p>All rooms are booked for {selectedTimeSlot} on {selectedDate.toLocaleDateString()}.</p>
          <p>Please try a different time slot or date.</p>
          <div className="suggestion-actions">
            <button 
              className="btn btn-outline btn-small"
              onClick={() => window.location.reload()}
            >
              <i className="fas fa-clock"></i>
              Try Different Time
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="room-selector-container">
      <div className="room-selector-header">
        <h3>Select a Room</h3>
        <p>
          {availableRooms.length} room{availableRooms.length !== 1 ? 's' : ''} to choose from
          {selectedDate && selectedTimeSlot && (
            <span> for {selectedTimeSlot} on {selectedDate.toLocaleDateString('en-US', { 
              weekday: 'short', 
              month: 'short', 
              day: 'numeric' 
            })}</span>
          )}
        </p>
      </div>

      <div className="room-grid">
        {availableRooms.map((room) => (
          <button
            key={room.id}
            className={`room-card ${selectedRoom?.id === room.id ? 'selected' : ''}`}
            onClick={() => handleRoomClick(room)}
          >
            <div className="room-header">
              <h4 className="room-name">{room.name}</h4>
              <div className="room-capacity">
                <i className="fas fa-users"></i>
                <span>{room.capacity} people</span>
              </div>
            </div>
            
            <div className="room-location">
              <i className="fas fa-map-marker-alt"></i>
              <span>{room.location?.fullAddress || room.location}</span>
            </div>

            {selectedRoom?.id === room.id && (
              <div className="room-selected-indicator">
                <i className="fas fa-check-circle"></i>
                <span>Selected</span>
              </div>
            )}
          </button>
        ))}
      </div>

      {/* Duration Selection - only show if a room is selected */}
      {selectedRoom && (
        <div className="duration-selector">
          <div className="duration-header">
            <h4>Select Duration</h4>
            <p>
              How long will your meeting be? 
              {loadingDurations && <span className="loading-text"> Checking availability...</span>}
            </p>
          </div>

          {loadingDurations ? (
            <div className="duration-loading">
              <div className="loading-spinner small"></div>
            </div>
          ) : availableDurations.length > 0 ? (
            <div className="duration-options">
              {availableDurations.map((duration) => (
                <button
                  key={duration}
                  className={`duration-button ${selectedDuration === duration ? 'selected' : ''}`}
                  onClick={() => handleDurationClick(duration)}
                >
                  <span className="duration-time">{formatDuration(duration)}</span>
                  <span className="duration-label">
                    {duration === 30 ? 'Quick' : 
                     duration === 60 ? 'Standard' : 
                     duration === 90 ? 'Extended' : 'Long'}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="duration-unavailable">
              <p>No durations available for this room and time. Please select a different room or time.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default NewRoomSelector;
