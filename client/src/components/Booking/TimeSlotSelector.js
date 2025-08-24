import React from 'react';
import './TimeSlotSelector.css';

const TimeSlotSelector = ({ 
  selectedDate, 
  selectedTimeSlot, 
  availableTimeSlots, 
  onTimeSlotSelect, 
  bookings, 
  meetingRooms 
}) => {
  
  const getTimeSlotAvailability = (timeSlot) => {
    if (!selectedDate) return 0;
    
    const dateString = selectedDate.toISOString().split('T')[0];
    const bookedRoomsForSlot = bookings.filter(
      booking => booking.date === dateString && booking.timeSlot === timeSlot
    );
    
    const availableRooms = meetingRooms.length - bookedRoomsForSlot.length;
    return availableRooms;
  };

  const isTimeSlotDisabled = (timeSlot) => {
    if (!selectedDate) return true;
    
    // Check if the selected date is today and the time has passed
    const today = new Date();
    const isToday = selectedDate.toDateString() === today.toDateString();
    
    if (isToday) {
      const [hours, minutes] = timeSlot.split(':');
      const slotTime = new Date(today);
      slotTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);
      
      // Disable if the time has already passed
      if (slotTime <= today) {
        return true;
      }
    }
    
    // Check if all rooms are booked for this time slot
    return getTimeSlotAvailability(timeSlot) === 0;
  };

  const getAvailabilityClass = (availableRooms, totalRooms) => {
    if (availableRooms === 0) return 'unavailable';
    if (availableRooms <= totalRooms * 0.3) return 'low';
    if (availableRooms <= totalRooms * 0.7) return 'medium';
    return 'high';
  };

  const formatTime = (timeSlot) => {
    const [hours, minutes] = timeSlot.split(':');
    const hour12 = parseInt(hours) > 12 ? parseInt(hours) - 12 : parseInt(hours);
    const ampm = parseInt(hours) >= 12 ? 'PM' : 'AM';
    const displayHour = hour12 === 0 ? 12 : hour12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  if (!selectedDate) {
    return (
      <div className="time-slot-container">
        <div className="time-slot-placeholder">
          <div className="placeholder-icon">
            <i className="fas fa-calendar-day"></i>
          </div>
          <p className="placeholder-text">Please select a date first</p>
        </div>
      </div>
    );
  }

  return (
    <div className="time-slot-container">
      <div className="time-slot-grid">
        {availableTimeSlots.map((timeSlot) => {
          const availableRooms = getTimeSlotAvailability(timeSlot);
          const totalRooms = meetingRooms.length;
          const disabled = isTimeSlotDisabled(timeSlot);
          const selected = selectedTimeSlot === timeSlot;
          const availabilityClass = getAvailabilityClass(availableRooms, totalRooms);
          
          return (
            <button
              key={timeSlot}
              className={`time-slot-btn ${
                selected ? 'selected' : ''
              } ${
                disabled ? 'disabled' : ''
              } ${
                !disabled ? availabilityClass : ''
              }`}
              onClick={() => !disabled && onTimeSlotSelect(timeSlot)}
              disabled={disabled}
              aria-label={`${formatTime(timeSlot)}, ${
                disabled 
                  ? 'Not available' 
                  : `${availableRooms} of ${totalRooms} rooms available`
              }`}
            >
              <div className="time-display">
                {formatTime(timeSlot)}
              </div>
              
              {!disabled && (
                <div className="availability-info">
                  <div className={`availability-bar ${availabilityClass}`}>
                    <div 
                      className="availability-fill"
                      style={{ 
                        width: `${(availableRooms / totalRooms) * 100}%` 
                      }}
                    ></div>
                  </div>
                  <div className="rooms-available">
                    {availableRooms} room{availableRooms !== 1 ? 's' : ''} available
                  </div>
                </div>
              )}
              
              {disabled && availableRooms === 0 && (
                <div className="fully-booked">
                  <i className="fas fa-times"></i>
                  <span>Fully Booked</span>
                </div>
              )}
              
              {disabled && getTimeSlotAvailability(timeSlot) > 0 && (
                <div className="time-passed">
                  <i className="fas fa-clock"></i>
                  <span>Time Passed</span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Time slot legend */}
      <div className="time-slot-legend">
        <div className="legend-title">Availability:</div>
        <div className="legend-items">
          <div className="legend-item">
            <div className="legend-indicator high"></div>
            <span>High</span>
          </div>
          <div className="legend-item">
            <div className="legend-indicator medium"></div>
            <span>Medium</span>
          </div>
          <div className="legend-item">
            <div className="legend-indicator low"></div>
            <span>Limited</span>
          </div>
          <div className="legend-item">
            <div className="legend-indicator unavailable"></div>
            <span>Full</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TimeSlotSelector;
