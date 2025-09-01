import React, { useState, useEffect } from 'react';
import './TimeSlotSelector.css';

const NewTimeSlotSelector = ({ 
  selectedDate, 
  selectedTimeSlot, 
  onTimeSlotSelect
}) => {
  const [availableSlots, setAvailableSlots] = useState([]);
  const [loading, setLoading] = useState(false);

  // Load available slots when date changes
  useEffect(() => {
    if (selectedDate) {
      loadAvailableSlots();
    } else {
      setAvailableSlots([]);
    }
  }, [selectedDate]);

  const loadAvailableSlots = async () => {
    try {
      setLoading(true);
      const dateString = selectedDate.toISOString().split('T')[0];
      const response = await fetch(`/api/availability/slots?date=${dateString}`);
      const result = await response.json();
      
      if (result.success) {
        setAvailableSlots(result.data.slots);
      } else {
        console.error('Failed to load available slots:', result.message);
        setAvailableSlots([]);
      }
    } catch (error) {
      console.error('Error loading available slots:', error);
      setAvailableSlots([]);
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (timeSlot) => {
    const [hours, minutes] = timeSlot.split(':');
    const hour24 = parseInt(hours);
    let hour12 = hour24 > 12 ? hour24 - 12 : hour24;
    if (hour12 === 0) hour12 = 12; // Handle midnight and noon
    const ampm = hour24 >= 12 ? 'PM' : 'AM';
    return `${hour12}:${minutes} ${ampm}`;
  };

  const handleSlotClick = (slot) => {
    if (slot.isAvailable) {
      onTimeSlotSelect(slot.time);
    }
  };

  if (!selectedDate) {
    return (
      <div className="time-slot-container">
        <div className="time-slot-placeholder">
          <div className="placeholder-icon">
            <i className="fas fa-clock"></i>
          </div>
          <h3>Select a Date First</h3>
          <p>Please choose a date from the calendar to see available time slots</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="time-slot-container">
        <div className="time-slot-loading">
          <div className="loading-spinner"></div>
          <p>Loading available time slots...</p>
        </div>
      </div>
    );
  }

  if (availableSlots.length === 0) {
    return (
      <div className="time-slot-container">
        <div className="time-slot-placeholder">
          <div className="placeholder-icon">
            <i className="fas fa-clock"></i>
          </div>
          <h3>No Available Times</h3>
          <p>No time slots are available for the selected date. Please choose a different date.</p>
        </div>
      </div>
    );
  }

  const availableCount = availableSlots.filter(slot => slot.isAvailable).length;
  const totalCount = availableSlots.length;

  return (
    <div className="time-slot-container">
      <div className="time-slot-header">
        <h3>Available Time Slots</h3>
        <p>{availableCount} of {totalCount} slots available for {selectedDate.toLocaleDateString()}</p>
      </div>

      <div className="time-slot-grid">
        {availableSlots.map((slot, index) => (
          <button
            key={index}
            className={`time-slot ${
              !slot.isAvailable ? 'unavailable' : ''
            } ${
              selectedTimeSlot === slot.time ? 'selected' : ''
            }`}
            onClick={() => handleSlotClick(slot)}
            disabled={!slot.isAvailable}
          >
            <div className="slot-time">
              {formatTime(slot.time)}
            </div>
            <div className="slot-status">
              {slot.isAvailable ? (
                <span className="status-available">
                  <i className="fas fa-check-circle"></i>
                  Available
                </span>
              ) : (
                <span className="status-unavailable">
                  <i className="fas fa-times-circle"></i>
                  Booked
                </span>
              )}
            </div>
          </button>
        ))}
      </div>

      <div className="time-slot-legend">
        <div className="legend-item">
          <div className="legend-indicator available"></div>
          <span>Available</span>
        </div>
        <div className="legend-item">
          <div className="legend-indicator unavailable"></div>
          <span>Fully booked</span>
        </div>
        <div className="legend-item">
          <div className="legend-indicator selected"></div>
          <span>Selected</span>
        </div>
      </div>
    </div>
  );
};

export default NewTimeSlotSelector;
