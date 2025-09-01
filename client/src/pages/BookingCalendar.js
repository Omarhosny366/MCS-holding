import React, { useState, useEffect } from 'react';
import Header from '../components/Layout/Header';
import Footer from '../components/Layout/Footer';
import Calendar from '../components/Booking/Calendar';
import TimeSlotSelector from '../components/Booking/TimeSlotSelector';
import RoomSelector from '../components/Booking/RoomSelector';
import BookingForm from '../components/Booking/BookingForm';
import Modal from '../components/Common/Modal';
import Loading from '../components/Common/Loading';
import { useNotify } from '../hooks/useNotify';
import './BookingCalendar.css';

const BookingCalendar = () => {
  // State management
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState(null);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [showBookingForm, setShowBookingForm] = useState(false);
  // const [availableTimeSlots, setAvailableTimeSlots] = useState([]);
  const [availableRooms, setAvailableRooms] = useState([]);
  const [meetingRooms, setMeetingRooms] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const { notify } = useNotify();

  // Load meeting rooms from API
  useEffect(() => {
    loadMeetingRooms();
  }, []);

  const loadMeetingRooms = async (date = null, timeSlot = null, duration = 60) => {
    try {
      setLoading(true);
      
      // Build query parameters
      const params = new URLSearchParams();
      if (date) params.append('date', date);
      if (timeSlot) params.append('timeSlot', timeSlot);
      if (duration) params.append('duration', duration.toString());
      
      const queryString = params.toString() ? `?${params.toString()}` : '';
      const response = await fetch(`/api/bookings/rooms${queryString}`);
      
      if (response.ok) {
        const data = await response.json();
        const rooms = data.data || [];
        
        // Format rooms for the component
        const formattedRooms = rooms.map(room => ({
          _id: room.id,
          id: room.id, // Keep both for compatibility
          name: room.name,
          description: room.description,
          capacity: room.capacity,
          location: room.location?.fullAddress || room.location,
          amenities: (room.amenities || []).map(amenity => 
            typeof amenity === 'object' ? amenity.name : amenity
          ),
          available: room.available !== undefined ? room.available : true,
          weeklySchedule: room.weeklySchedule || [],
          timeSlots: room.timeSlots || []
        }));
        
        setMeetingRooms(formattedRooms);
        
        // If date/time are specified, only show available rooms
        if (date && timeSlot) {
          const availableOnly = formattedRooms.filter(room => room.available);
          setAvailableRooms(availableOnly);
        } else {
          setAvailableRooms(formattedRooms);
        }
        
      } else {
        console.error('Failed to load rooms:', response.status);
        setMeetingRooms([]);
        setAvailableRooms([]);
      }
      
      setLoading(false);
    } catch (error) {
      console.error('Error loading meeting rooms:', error);
      setMeetingRooms([]);
      setAvailableRooms([]);
      setLoading(false);
    }
  };

  // Generate available time slots (8 AM to 6 PM, 30-minute intervals)
  const generateTimeSlots = () => {
    const slots = [];
    for (let hour = 8; hour < 18; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        slots.push(timeString);
      }
    }
    return slots;
  };

  // Update available rooms when date and time slot are selected
  useEffect(() => {
    if (selectedDate && selectedTimeSlot) {
      const dateString = selectedDate.toISOString().split('T')[0];
      // Reload rooms with availability check for the selected date/time
      loadMeetingRooms(dateString, selectedTimeSlot, 60);
      setSelectedRoom(null); // Reset room selection when date/time changes
    }
  }, [selectedDate, selectedTimeSlot]);

  const handleDateSelect = (date) => {
    setSelectedDate(date);
    setSelectedTimeSlot(null);
    setSelectedRoom(null);
  };

  const handleTimeSlotSelect = (timeSlot) => {
    setSelectedTimeSlot(timeSlot);
    setSelectedRoom(null);
  };

  const handleRoomSelect = (room) => {
    setSelectedRoom(room);
  };

  const handleBookRoom = () => {
    if (selectedDate && selectedTimeSlot && selectedRoom) {
      setShowBookingForm(true);
    }
  };

  const handleBookingSubmit = async (formData) => {
    setSubmitting(true);
    
    try {
      // Get auth token if available
      const token = localStorage.getItem('token');
      const headers = {
        'Content-Type': 'application/json'
      };
      
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      // Submit booking to real API
      const bookingData = {
        roomId: selectedRoom._id,
        date: selectedDate.toISOString().split('T')[0],
        timeSlot: {
          startTime: selectedTimeSlot,
          duration: formData.duration || 60
        },
        bookingDetails: {
          title: formData.meetingTitle,
          purpose: formData.purpose,
          expectedAttendeeCount: formData.attendeeCount,
          organizer: {
            name: formData.organizerName,
            email: formData.organizerEmail
          },
          specialRequests: formData.specialRequests
        }
      };

      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers,
        body: JSON.stringify(bookingData)
      });

      const result = await response.json();

      if (response.ok && result.success) {
        // Add the new booking to prevent double booking
        const newBooking = {
          roomId: selectedRoom._id,
          date: selectedDate.toISOString().split('T')[0],
          timeSlot: selectedTimeSlot,
          duration: formData.duration || 60
        };
        setBookings(prev => [...prev, newBooking]);
        
        // Show success notification
        const roomName = selectedRoom.name;
        const bookingDate = selectedDate.toLocaleDateString();
        notify.booking.confirmed(roomName, bookingDate);
        notify.info(`You will receive a calendar invite at ${formData.organizerEmail} shortly.`, 'Email Confirmation');
        
        // Optionally send push notification to admins about the new booking
        if (formData.notifyAdmins) {
          notify.push.admins(
            'New Room Booking', 
            `${formData.organizerName} has booked ${roomName} on ${bookingDate} at ${selectedTimeSlot}`,
            { type: 'info', priority: 'low' }
          ).catch(() => {
            // Silently handle push notification failures
          });
        }
      } else {
        throw new Error(result.message || 'Failed to create booking');
      }
      
      // Reset form
      setShowBookingForm(false);
      setSelectedDate(null);
      setSelectedTimeSlot(null);
      setSelectedRoom(null);
      
    } catch (error) {
      console.error('Booking error:', error);
      notify.error('There was an error processing your booking. Please try again.', 'Booking Failed');
      
      // Check if it's a conflict error
      if (error.message.includes('conflict') || error.message.includes('unavailable')) {
        notify.booking.conflict();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isBookingReady = selectedDate && selectedTimeSlot && selectedRoom;

  if (loading) {
    return (
      <div className="booking-page">
        <Header />
        <Loading text="Loading meeting rooms..." />
        <Footer />
      </div>
    );
  }

  return (
    <div className="booking-page">
      <Header />
      
      <main className="booking-main">
        {/* Page Header */}
        <section className="booking-hero">
          <div className="container">
            <div className="hero-content">
              <h1 className="page-title">
                <i className="fas fa-calendar-alt"></i>
                Book Meeting Room
              </h1>
              <p className="page-subtitle">
                Reserve your meeting space with calendar integration and automatic email reminders
              </p>
            </div>
          </div>
        </section>

        {/* Booking Steps */}
        <section className="booking-steps">
          <div className="container">
            <div className="steps-indicator">
              <div className={`step ${selectedDate ? 'completed' : 'active'}`}>
                <div className="step-number">1</div>
                <div className="step-label">Select Date</div>
              </div>
              <div className={`step ${selectedTimeSlot ? 'completed' : selectedDate ? 'active' : ''}`}>
                <div className="step-number">2</div>
                <div className="step-label">Choose Time</div>
              </div>
              <div className={`step ${selectedRoom ? 'completed' : selectedTimeSlot ? 'active' : ''}`}>
                <div className="step-number">3</div>
                <div className="step-label">Pick Room</div>
              </div>
              <div className={`step ${isBookingReady ? 'active' : ''}`}>
                <div className="step-number">4</div>
                <div className="step-label">Book & Confirm</div>
              </div>
            </div>
          </div>
        </section>

        {/* Booking Interface */}
        <section className="booking-interface">
          <div className="container">
            <div className="booking-grid">
              {/* Calendar Section */}
              <div className="booking-section">
                <div className="section-header">
                  <h2>
                    <i className="fas fa-calendar"></i>
                    Select Date
                  </h2>
                  <p>Choose your preferred meeting date</p>
                </div>
                
                <Calendar
                  selectedDate={selectedDate}
                  onDateSelect={handleDateSelect}
                  bookings={bookings}
                  meetingRooms={meetingRooms}
                />
              </div>

              {/* Time Slots Section */}
              <div className="booking-section">
                <div className="section-header">
                  <h2>
                    <i className="fas fa-clock"></i>
                    Available Times
                  </h2>
                  <p>
                    {selectedDate 
                      ? `Select time for ${selectedDate.toLocaleDateString()}`
                      : 'Please select a date first'
                    }
                  </p>
                </div>
                
                <TimeSlotSelector
                  selectedDate={selectedDate}
                  selectedTimeSlot={selectedTimeSlot}
                  availableTimeSlots={generateTimeSlots()}
                  onTimeSlotSelect={handleTimeSlotSelect}
                  bookings={bookings}
                  meetingRooms={meetingRooms}
                />
              </div>

              {/* Room Selection Section */}
              <div className="booking-section">
                <div className="section-header">
                  <h2>
                    <i className="fas fa-door-open"></i>
                    Choose Room
                  </h2>
                  <p>
                    {selectedTimeSlot 
                      ? `Available rooms for ${selectedTimeSlot}`
                      : 'Please select a time slot first'
                    }
                  </p>
                </div>
                
                <RoomSelector
                  selectedRoom={selectedRoom}
                  availableRooms={availableRooms}
                  onRoomSelect={handleRoomSelect}
                  disabled={!selectedDate || !selectedTimeSlot}
                />
              </div>
            </div>

            {/* Booking Summary & Action */}
            {isBookingReady && (
              <div className="booking-summary">
                <div className="summary-card">
                  <div className="summary-header">
                    <h3>
                      <i className="fas fa-check-circle"></i>
                      Booking Summary
                    </h3>
                  </div>
                  
                  <div className="summary-details">
                    <div className="detail-row">
                      <span className="label">Date:</span>
                      <span className="value">{selectedDate.toLocaleDateString('en-US', { 
                        weekday: 'long', 
                        year: 'numeric', 
                        month: 'long', 
                        day: 'numeric' 
                      })}</span>
                    </div>
                    
                    <div className="detail-row">
                      <span className="label">Time:</span>
                      <span className="value">{selectedTimeSlot}</span>
                    </div>
                    
                    <div className="detail-row">
                      <span className="label">Room:</span>
                      <span className="value">{selectedRoom.name}</span>
                    </div>
                    
                    <div className="detail-row">
                      <span className="label">Capacity:</span>
                      <span className="value">{selectedRoom.capacity} people</span>
                    </div>
                    
                    <div className="detail-row">
                      <span className="label">Location:</span>
                      <span className="value">{selectedRoom.location?.fullAddress || selectedRoom.location}</span>
                    </div>
                  </div>
                  
                  <div className="summary-actions">
                    <button 
                      onClick={handleBookRoom}
                      className="btn btn-accent book-now-btn"
                    >
                      <i className="fas fa-calendar-plus"></i>
                      Complete Booking
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />

      {/* Booking Form Modal */}
      {showBookingForm && (
        <Modal
          isOpen={showBookingForm}
          onClose={() => {
            if (!submitting) {
              setShowBookingForm(false);
            }
          }}
          title="Complete Your Booking"
          size="large"
        >
          <BookingForm
            selectedDate={selectedDate}
            selectedTimeSlot={selectedTimeSlot}
            selectedRoom={selectedRoom}
            onSubmit={handleBookingSubmit}
            onCancel={() => setShowBookingForm(false)}
            isSubmitting={submitting}
          />
        </Modal>
      )}
    </div>
  );
};

export default BookingCalendar;
