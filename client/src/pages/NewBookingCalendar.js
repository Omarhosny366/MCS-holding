import React, { useState } from 'react';
import Header from '../components/Layout/Header';
import Footer from '../components/Layout/Footer';
import NewCalendar from '../components/Booking/NewCalendar';
import NewTimeSlotSelector from '../components/Booking/NewTimeSlotSelector';
import NewRoomSelector from '../components/Booking/NewRoomSelector';
import NewBookingForm from '../components/Booking/NewBookingForm';
import Modal from '../components/Common/Modal';
import { useNotify } from '../hooks/useNotify';
import { useAuth } from '../contexts/AuthContext';
import './BookingCalendar.css';
import '../components/Booking/NewComponents.css';

const NewBookingCalendar = () => {
  const { user } = useAuth();
  const { notify } = useNotify();
  
  // State management
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState(null);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [selectedDuration, setSelectedDuration] = useState(null);
  const [showBookingForm, setShowBookingForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Reset selections when date changes
  const handleDateSelect = (date) => {
    setSelectedDate(date);
    setSelectedTimeSlot(null);
    setSelectedRoom(null);
    setSelectedDuration(null);
    setShowBookingForm(false);
  };

  // Reset room and duration when time slot changes
  const handleTimeSlotSelect = (timeSlot) => {
    setSelectedTimeSlot(timeSlot);
    setSelectedRoom(null);
    setSelectedDuration(null);
    setShowBookingForm(false);
  };

  // Reset duration when room changes
  const handleRoomSelect = (room) => {
    setSelectedRoom(room);
    setSelectedDuration(null);
    setShowBookingForm(false);
  };

  const handleDurationSelect = (duration) => {
    setSelectedDuration(duration);
  };

  const handleProceedToBooking = () => {
    if (selectedDate && selectedTimeSlot && selectedRoom && selectedDuration) {
      setShowBookingForm(true);
    } else {
      notify.warning('Please complete all selections before proceeding');
    }
  };

  const handleBookingSubmit = async (bookingData) => {
    if (!user) {
      notify.error('You must be logged in to create a booking');
      return;
    }

    try {
      setSubmitting(true);
      
      // Update the booking data with the correct user ID
      const updatedBookingData = {
        ...bookingData,
        organizerUserId: user._id || user.id
      };
      
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}` // If using JWT
        },
        credentials: 'include', // If using cookies
        body: JSON.stringify(updatedBookingData)
      });

      const result = await response.json();

      if (response.ok && result.success) {
        notify.success('Booking created successfully! Confirmation emails have been sent.');
        
        // Reset the form
        setSelectedDate(null);
        setSelectedTimeSlot(null);
        setSelectedRoom(null);
        setSelectedDuration(null);
        setShowBookingForm(false);
        
        // Optionally redirect to booking confirmation or user's bookings
        // navigate('/booking-confirmation', { state: { booking: result.data } });
        
      } else {
        const errorMessage = result.message || 'Failed to create booking';
        notify.error(errorMessage);
        
        if (result.code === 'TIME_CONFLICT') {
          // Handle time conflicts by resetting selections
          notify.booking.conflict();
          setSelectedTimeSlot(null);
          setSelectedRoom(null);
          setSelectedDuration(null);
          setShowBookingForm(false);
        }
      }
    } catch (error) {
      console.error('Error creating booking:', error);
      notify.error('Network error. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseBookingForm = () => {
    setShowBookingForm(false);
  };

  const canProceed = selectedDate && selectedTimeSlot && selectedRoom && selectedDuration;
  
  const getStepNumber = () => {
    if (!selectedDate) return 1;
    if (!selectedTimeSlot) return 2;
    if (!selectedRoom || !selectedDuration) return 3;
    return 4;
  };

  return (
    <div className="page-container">
      <Header />
      
      <main className="booking-calendar-page">
        <div className="container">
          <div className="page-header">
            <h1>Book a Meeting Room</h1>
            <p>Select your preferred date, time, and room for your meeting</p>
          </div>

          {/* Progress Indicator */}
          <div className="booking-progress">
            <div className="progress-steps">
              <div className={`step ${selectedDate ? 'completed' : getStepNumber() === 1 ? 'current' : ''}`}>
                <div className="step-number">1</div>
                <div className="step-label">Select Date</div>
              </div>
              <div className={`step ${selectedTimeSlot ? 'completed' : getStepNumber() === 2 ? 'current' : ''}`}>
                <div className="step-number">2</div>
                <div className="step-label">Choose Time</div>
              </div>
              <div className={`step ${(selectedRoom && selectedDuration) ? 'completed' : getStepNumber() === 3 ? 'current' : ''}`}>
                <div className="step-number">3</div>
                <div className="step-label">Pick Room & Duration</div>
              </div>
              <div className={`step ${getStepNumber() === 4 ? 'current' : ''}`}>
                <div className="step-number">4</div>
                <div className="step-label">Booking Details</div>
              </div>
            </div>
          </div>

          <div className="booking-content">
            {/* Step 1: Calendar */}
            <div className="booking-section">
              <div className="section-header">
                <h2>
                  <span className="step-icon">📅</span>
                  Step 1: Select a Date
                </h2>
                {selectedDate && (
                  <div className="selection-summary">
                    Selected: {selectedDate.toLocaleDateString()}
                  </div>
                )}
              </div>
              <NewCalendar 
                selectedDate={selectedDate}
                onDateSelect={handleDateSelect}
              />
            </div>

            {/* Step 2: Time Slots */}
            {selectedDate && (
              <div className="booking-section">
                <div className="section-header">
                  <h2>
                    <span className="step-icon">🕒</span>
                    Step 2: Choose Time Slot
                  </h2>
                  {selectedTimeSlot && (
                    <div className="selection-summary">
                      Selected: {selectedTimeSlot}
                    </div>
                  )}
                </div>
                <NewTimeSlotSelector
                  selectedDate={selectedDate}
                  selectedTimeSlot={selectedTimeSlot}
                  onTimeSlotSelect={handleTimeSlotSelect}
                />
              </div>
            )}

            {/* Step 3: Room and Duration */}
            {selectedDate && selectedTimeSlot && (
              <div className="booking-section">
                <div className="section-header">
                  <h2>
                    <span className="step-icon">🏢</span>
                    Step 3: Select Room & Duration
                  </h2>
                  {selectedRoom && selectedDuration && (
                    <div className="selection-summary">
                      {selectedRoom.name} - {selectedDuration} minutes
                    </div>
                  )}
                </div>
                <NewRoomSelector
                  selectedDate={selectedDate}
                  selectedTimeSlot={selectedTimeSlot}
                  selectedRoom={selectedRoom}
                  selectedDuration={selectedDuration}
                  onRoomSelect={handleRoomSelect}
                  onDurationSelect={handleDurationSelect}
                />
              </div>
            )}

            {/* Proceed Button */}
            {canProceed && (
              <div className="proceed-section">
                <h3>🎉 Ready to Book!</h3>
                <p>You've selected all the details. Let's create your meeting!</p>
                <button
                  className="btn btn-primary btn-large"
                  onClick={handleProceedToBooking}
                >
                  <i className="fas fa-calendar-check"></i>
                  Create My Meeting
                </button>
                <div style={{ marginTop: '1rem', fontSize: '0.9rem', color: '#6c757d' }}>
                  <i className="fas fa-info-circle" style={{ marginRight: '0.5rem' }}></i>
                  You can invite colleagues in the next step
                </div>
              </div>
            )}
          </div>

          {/* Quick Actions */}
          <div className="quick-actions">
            <h3>Quick Actions</h3>
            <div className="action-buttons">
              <button className="btn btn-outline" onClick={() => window.location.reload()}>
                <i className="fas fa-redo"></i>
                Start Over
              </button>
              <button 
                className="btn btn-outline"
                onClick={() => {
                  // Navigate to user's bookings page
                  window.location.href = '/booking'; // Or use React Router
                }}
              >
                <i className="fas fa-calendar-check"></i>
                View My Bookings
              </button>
            </div>
          </div>
        </div>
      </main>

      <Footer />

      {/* Booking Form Modal */}
      {showBookingForm && (
        <Modal 
          isOpen={showBookingForm} 
          onClose={handleCloseBookingForm}
          size="large"
        >
          <NewBookingForm
            selectedDate={selectedDate}
            selectedTimeSlot={selectedTimeSlot}
            selectedRoom={selectedRoom}
            selectedDuration={selectedDuration}
            onSubmit={handleBookingSubmit}
            onCancel={handleCloseBookingForm}
            isSubmitting={submitting}
          />
        </Modal>
      )}
    </div>
  );
};

export default NewBookingCalendar;
