import React, { useState } from 'react';
import './Calendar.css';

const Calendar = ({ selectedDate, onDateSelect, bookings, meetingRooms }) => {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  
  const today = new Date();
  const startOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
  const startOfCalendar = new Date(startOfMonth);
  startOfCalendar.setDate(startOfCalendar.getDate() - startOfCalendar.getDay());
  
  const days = [];
  const current = new Date(startOfCalendar);
  
  // Generate 42 days (6 weeks) for the calendar grid
  for (let i = 0; i < 42; i++) {
    days.push(new Date(current));
    current.setDate(current.getDate() + 1);
  }

  const isDateDisabled = (date) => {
    // Disable past dates
    const dateString = date.toDateString();
    const todayString = today.toDateString();
    return new Date(dateString) < new Date(todayString);
  };

  const getDateAvailability = (date) => {
    const dateString = date.toISOString().split('T')[0];
    const dateBookings = bookings.filter(booking => booking.date === dateString);
    
    // Calculate availability percentage
    const totalSlots = 18; // Total time slots per day
    const totalRooms = meetingRooms.length;
    const totalPossibleBookings = totalSlots * totalRooms;
    const bookedSlots = dateBookings.length;
    
    if (bookedSlots === 0) return 'high';
    if (bookedSlots <= totalPossibleBookings * 0.3) return 'medium';
    if (bookedSlots <= totalPossibleBookings * 0.7) return 'low';
    return 'full';
  };

  const isCurrentMonth = (date) => {
    return date.getMonth() === currentMonth.getMonth();
  };

  const isToday = (date) => {
    return date.toDateString() === today.toDateString();
  };

  const isSelected = (date) => {
    return selectedDate && date.toDateString() === selectedDate.toDateString();
  };

  const handleDateClick = (date) => {
    if (!isDateDisabled(date) && isCurrentMonth(date)) {
      onDateSelect(date);
    }
  };

  const goToPreviousMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1));
  };

  const goToNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1));
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="calendar-container">
      {/* Calendar Header */}
      <div className="calendar-header">
        <button 
          className="calendar-nav-btn" 
          onClick={goToPreviousMonth}
          aria-label="Previous month"
        >
          <i className="fas fa-chevron-left"></i>
        </button>
        
        <h3 className="calendar-title">
          {monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}
        </h3>
        
        <button 
          className="calendar-nav-btn" 
          onClick={goToNextMonth}
          aria-label="Next month"
        >
          <i className="fas fa-chevron-right"></i>
        </button>
      </div>

      {/* Days of Week */}
      <div className="calendar-weekdays">
        {dayNames.map(day => (
          <div key={day} className="weekday-header">
            {day}
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="calendar-grid">
        {days.map((date, index) => {
          const disabled = isDateDisabled(date);
          const currentMonthDate = isCurrentMonth(date);
          const todayDate = isToday(date);
          const selectedDateClass = isSelected(date);
          const availability = currentMonthDate && !disabled ? getDateAvailability(date) : null;
          
          return (
            <button
              key={index}
              className={`calendar-day ${
                !currentMonthDate ? 'other-month' : ''
              } ${
                disabled ? 'disabled' : ''
              } ${
                todayDate ? 'today' : ''
              } ${
                selectedDateClass ? 'selected' : ''
              } ${
                availability ? `availability-${availability}` : ''
              }`}
              onClick={() => handleDateClick(date)}
              disabled={disabled || !currentMonthDate}
              aria-label={`${date.toLocaleDateString()}, ${
                availability === 'high' ? 'High availability' :
                availability === 'medium' ? 'Medium availability' :
                availability === 'low' ? 'Low availability' :
                availability === 'full' ? 'Fully booked' : ''
              }`}
            >
              <span className="day-number">{date.getDate()}</span>
              {availability && (
                <div className={`availability-indicator ${availability}`}>
                  <div className="availability-dot"></div>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="calendar-legend">
        <div className="legend-title">Availability:</div>
        <div className="legend-items">
          <div className="legend-item">
            <div className="legend-dot availability-high"></div>
            <span>High</span>
          </div>
          <div className="legend-item">
            <div className="legend-dot availability-medium"></div>
            <span>Medium</span>
          </div>
          <div className="legend-item">
            <div className="legend-dot availability-low"></div>
            <span>Low</span>
          </div>
          <div className="legend-item">
            <div className="legend-dot availability-full"></div>
            <span>Full</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Calendar;
