import React, { useState } from 'react';
import './CalendarPicker.css';

const CalendarPicker = ({ selectedDate, onDateSelect, availableDates }) => {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  
  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - firstDay.getDay());
    
    const days = [];
    const currentDate = new Date(startDate);
    
    for (let i = 0; i < 42; i++) { // 6 weeks * 7 days
      const dateString = currentDate.toISOString().split('T')[0];
      const isCurrentMonth = currentDate.getMonth() === month;
      const isToday = dateString === new Date().toISOString().split('T')[0];
      const isAvailable = availableDates.includes(dateString);
      const isSelected = selectedDate === dateString;
      const isWeekend = currentDate.getDay() === 0 || currentDate.getDay() === 6;
      
      days.push({
        date: new Date(currentDate),
        dateString,
        isCurrentMonth,
        isToday,
        isAvailable,
        isSelected,
        isWeekend
      });
      
      currentDate.setDate(currentDate.getDate() + 1);
    }
    
    return days;
  };

  const navigateMonth = (direction) => {
    const newMonth = new Date(currentMonth);
    newMonth.setMonth(newMonth.getMonth() + direction);
    setCurrentMonth(newMonth);
  };

  const days = getDaysInMonth(currentMonth);
  const monthName = currentMonth.toLocaleDateString('en-US', { 
    month: 'long', 
    year: 'numeric' 
  });

  return (
    <div className="calendar-picker">
      <div className="calendar-header">
        <button 
          className="nav-button" 
          onClick={() => navigateMonth(-1)}
          type="button"
        >
          ← 
        </button>
        <h3 className="month-title">{monthName}</h3>
        <button 
          className="nav-button" 
          onClick={() => navigateMonth(1)}
          type="button"
        >
          →
        </button>
      </div>
      
      <div className="weekdays">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
          <div key={day} className="weekday">{day}</div>
        ))}
      </div>
      
      <div className="calendar-grid">
        {days.map((day, index) => (
          <button
            key={index}
            type="button"
            className={`calendar-day ${day.isCurrentMonth ? 'current-month' : 'other-month'} ${
              day.isToday ? 'today' : ''
            } ${day.isSelected ? 'selected' : ''} ${
              day.isAvailable ? 'available' : 'unavailable'
            } ${day.isWeekend ? 'weekend' : ''}`}
            onClick={() => day.isAvailable && onDateSelect(day.dateString)}
            disabled={!day.isAvailable}
          >
            <span className="day-number">{day.date.getDate()}</span>
            {day.isToday && <span className="today-indicator">Today</span>}
          </button>
        ))}
      </div>
      
      <div className="calendar-legend">
        <div className="legend-item">
          <div className="legend-dot available"></div>
          <span>Available</span>
        </div>
        <div className="legend-item">
          <div className="legend-dot unavailable"></div>
          <span>Unavailable</span>
        </div>
        <div className="legend-item">
          <div className="legend-dot today"></div>
          <span>Today</span>
        </div>
      </div>
    </div>
  );
};

export default CalendarPicker;
