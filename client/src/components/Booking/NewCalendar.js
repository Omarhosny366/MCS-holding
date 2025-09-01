import React, { useState, useEffect } from 'react';
import './Calendar.css';

const NewCalendar = ({ selectedDate, onDateSelect }) => {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [availableDates, setAvailableDates] = useState([]);
  const [loading, setLoading] = useState(false);
  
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

  // Load available dates from new API
  useEffect(() => {
    loadAvailableDates();
  }, [currentMonth]);

  const loadAvailableDates = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/availability/dates');
      const result = await response.json();
      
      if (result.success) {
        setAvailableDates(result.data);
      } else {
        console.error('Failed to load available dates:', result.message);
        setAvailableDates([]);
      }
    } catch (error) {
      console.error('Error loading available dates:', error);
      setAvailableDates([]);
    } finally {
      setLoading(false);
    }
  };

  const isDateDisabled = (date) => {
    // Disable past dates
    const dateString = date.toDateString();
    const todayString = today.toDateString();
    return new Date(dateString) < new Date(todayString);
  };

  const isDateAvailable = (date) => {
    const dateString = date.toISOString().split('T')[0];
    return availableDates.includes(dateString);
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
    if (!isDateDisabled(date) && isCurrentMonth(date) && isDateAvailable(date)) {
      onDateSelect(date);
    }
  };

  const goToPreviousMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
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
          className="calendar-nav-button" 
          onClick={goToPreviousMonth}
          aria-label="Previous month"
        >
          ‹
        </button>
        <h2 className="calendar-title">
          {monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}
        </h2>
        <button 
          className="calendar-nav-button" 
          onClick={goToNextMonth}
          aria-label="Next month"
        >
          ›
        </button>
      </div>

      {/* Day Headers */}
      <div className="calendar-weekdays">
        {dayNames.map(day => (
          <div key={day} className="calendar-weekday">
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
          const available = currentMonthDate && !disabled && isDateAvailable(date);
          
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
                available ? 'available' : 'unavailable'
              }`}
              onClick={() => handleDateClick(date)}
              disabled={disabled || !currentMonthDate || !available}
              aria-label={`${date.toLocaleDateString()}, ${
                available ? 'Available' : 'No availability'
              }`}
            >
              <span className="day-number">{date.getDate()}</span>
              {available && (
                <div className="availability-indicator available">
                  <div className="availability-dot"></div>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="calendar-legend">
        <div className="legend-item">
          <div className="legend-dot available"></div>
          <span>Available</span>
        </div>
        <div className="legend-item">
          <div className="legend-dot unavailable"></div>
          <span>No availability</span>
        </div>
        <div className="legend-item">
          <div className="legend-dot disabled"></div>
          <span>Past date</span>
        </div>
      </div>

      {loading && (
        <div className="calendar-loading">
          Loading availability...
        </div>
      )}
    </div>
  );
};

export default NewCalendar;
