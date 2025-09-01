import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Header from '../../components/Layout/Header';
import Footer from '../../components/Layout/Footer';
import Modal from '../../components/Common/Modal';
import Loading from '../../components/Common/Loading';
import './ManageRooms.css';

const ManageRooms = () => {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    name: '', location: '', capacity: '', 
    amenities: [''], status: 'active'
  });

  // Load meeting rooms from real API
  useEffect(() => {
    const loadRooms = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem('adminToken');
        const response = await fetch('/api/bookings/rooms', {
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        
        if (response.ok) {
          const data = await response.json();
          // Handle both old and new response formats
          setRooms(data.data?.rooms || data.data || []);
        } else {
          console.log('Rooms endpoint not implemented yet');
          setRooms([]);
        }
      } catch (error) {
        console.error('Error loading rooms:', error);
        setRooms([]);
      } finally {
        setLoading(false);
      }
    };

    loadRooms();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleCreateRoom = () => {
    setFormData({ name: '', location: '', capacity: '', amenities: [''], status: 'active' });
    setSelectedRoom(null);
    setShowRoomModal(true);
  };

  const handleEditRoom = (room) => {
    setSelectedRoom(room);
    
    // Handle location object conversion
    const locationString = typeof room.location === 'object' 
      ? (room.location?.fullAddress || `${room.location?.building || ''} ${room.location?.floor || ''} ${room.location?.room || ''}`.trim() || '')
      : room.location || '';
    
    // Handle amenities object conversion
    const amenitiesArray = (room.amenities || []).map(amenity => 
      typeof amenity === 'object' 
        ? (amenity.name || amenity.description || '')
        : amenity || ''
    ).filter(amenity => amenity.trim() !== '');
    
    // Ensure at least one empty amenity for the form
    if (amenitiesArray.length === 0) {
      amenitiesArray.push('');
    }
    
    setFormData({
      name: room.name || '', 
      location: locationString, 
      capacity: (room.capacity || '').toString(),
      amenities: amenitiesArray, 
      status: room.status || 'active'
    });
    setShowRoomModal(true);
  };

  const handleSubmitRoom = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      if (selectedRoom) {
        setRooms(prev => prev.map(r => 
          r.id === selectedRoom.id ? 
          { ...selectedRoom, ...formData, capacity: parseInt(formData.capacity),
            amenities: formData.amenities.filter(a => a.trim()) } : r
        ));
        alert('Room updated successfully!');
      } else {
        const newRoom = {
          id: Date.now(), ...formData, capacity: parseInt(formData.capacity),
          amenities: formData.amenities.filter(a => a.trim()), bookingsThisWeek: 0
        };
        setRooms(prev => [newRoom, ...prev]);
        alert('Room created successfully!');
      }
      
      setShowRoomModal(false);
      setSelectedRoom(null);
    } catch (error) {
      alert('Error saving room');
    } finally {
      setSubmitting(false);
    }
  };

  const addAmenity = () => {
    setFormData(prev => ({ ...prev, amenities: [...prev.amenities, ''] }));
  };

  const updateAmenity = (index, value) => {
    setFormData(prev => ({
      ...prev, 
      amenities: prev.amenities.map((item, i) => i === index ? value : item)
    }));
  };

  const removeAmenity = (index) => {
    setFormData(prev => ({
      ...prev,
      amenities: prev.amenities.filter((_, i) => i !== index)
    }));
  };

  const getStatusColor = (status) => {
    const colors = { active: 'success', inactive: 'secondary', maintenance: 'warning' };
    return colors[status] || 'secondary';
  };

  if (loading) {
    return (
      <div className="manage-rooms">
        <Header />
        <Loading text="Loading rooms..." />
        <Footer />
      </div>
    );
  }

  return (
    <div className="manage-rooms">
      <Header />

      <main className="admin-main">
        <section className="admin-header">
          <div className="container">
            <div className="header-content">
              <div className="header-text">
                <div className="breadcrumb">
                  <Link to="/admin" className="breadcrumb-link">
                    <i className="fas fa-tachometer-alt"></i>
                    Admin Dashboard
                  </Link>
                  <i className="fas fa-chevron-right"></i>
                  <span>Manage Rooms</span>
                </div>
                <h1 className="page-title">
                  <i className="fas fa-door-open"></i>
                  Meeting Rooms Configuration
                </h1>
              </div>
              <div className="header-actions">
                <button onClick={handleCreateRoom} className="btn btn-accent">
                  <i className="fas fa-plus"></i>
                  Add Room
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="admin-content">
          <div className="container">
            <div className="content-header">
              <h2>Meeting Rooms ({rooms.length})</h2>
            </div>

            <div className="rooms-grid">
              {rooms.map((room) => (
                <div key={room.id || room._id} className="room-card">
                  <div className="room-header">
                    <div className="room-info">
                      <h3>{room.name || 'Unnamed Room'}</h3>
                      <span className="room-location">
                        {typeof room.location === 'object' 
                          ? (room.location?.fullAddress || `${room.location?.building || ''} ${room.location?.floor || ''} ${room.location?.room || ''}`.trim() || 'No location specified')
                          : room.location || 'No location specified'
                        }
                      </span>
                    </div>
                    <span className={`badge badge-${getStatusColor(room.status || 'active')}`}>
                      {room.status || 'active'}
                    </span>
                  </div>

                  <div className="room-details">
                    <div className="detail-item">
                      <i className="fas fa-users"></i>
                      <span>Capacity: {room.capacity || 'N/A'} people</span>
                    </div>
                    <div className="detail-item">
                      <i className="fas fa-calendar-week"></i>
                      <span>{room.bookingsThisWeek || 0} bookings this week</span>
                    </div>
                  </div>

                  <div className="room-amenities">
                    <h4>Amenities:</h4>
                    <div className="amenities-list">
                      {(room.amenities || []).map((amenity, index) => (
                        <span key={index} className="amenity-tag">
                          {typeof amenity === 'object' 
                            ? (amenity.name || amenity.description || 'Unknown amenity')
                            : amenity || 'Unknown amenity'
                          }
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="room-actions">
                    <button 
                      onClick={() => handleEditRoom(room)} 
                      className="btn btn-sm btn-outline"
                      disabled={submitting}
                    >
                      <i className="fas fa-edit"></i>
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />

      {/* Room Modal */}
      {showRoomModal && (
        <Modal
          isOpen={showRoomModal}
          onClose={() => setShowRoomModal(false)}
          title={selectedRoom ? 'Edit Room' : 'Add New Room'}
          size="large"
        >
          <form onSubmit={handleSubmitRoom} className="room-form">
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label required">
                  <i className="fas fa-door-open"></i>
                  Room Name
                </label>
                <input
                  type="text" 
                  name="name" 
                  value={formData.name}
                  onChange={handleInputChange} 
                  className="form-input"
                  placeholder="Enter room name..."
                  required 
                  disabled={submitting}
                />
                <small className="form-hint">
                  Enter a descriptive name for the meeting room.
                </small>
              </div>

              <div className="form-group">
                <label className="form-label required">
                  <i className="fas fa-map-marker-alt"></i>
                  Location
                </label>
                <input
                  type="text" 
                  name="location" 
                  value={formData.location}
                  onChange={handleInputChange} 
                  className="form-input"
                  placeholder="Enter location (e.g., Floor 2, Building A)..."
                  required 
                  disabled={submitting}
                />
                <small className="form-hint">
                  Specify the physical location of the room.
                </small>
              </div>

              <div className="form-group">
                <label className="form-label required">
                  <i className="fas fa-users"></i>
                  Capacity
                </label>
                <input
                  type="number" 
                  name="capacity" 
                  value={formData.capacity}
                  onChange={handleInputChange} 
                  className="form-input"
                  placeholder="Enter maximum capacity..."
                  min="1" 
                  required 
                  disabled={submitting}
                />
                <small className="form-hint">
                  Maximum number of people the room can accommodate.
                </small>
              </div>

              <div className="form-group">
                <label className="form-label">
                  <i className="fas fa-toggle-on"></i>
                  Status
                </label>
                <select
                  name="status" 
                  value={formData.status}
                  onChange={handleInputChange} 
                  className="form-select"
                  disabled={submitting}
                >
                  <option value="active">🟢 Active</option>
                  <option value="inactive">🔴 Inactive</option>
                  <option value="maintenance">🟡 Under Maintenance</option>
                </select>
                <small className="form-hint">
                  Current availability status of the room.
                </small>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">
                <i className="fas fa-list"></i>
                Amenities
              </label>
              {formData.amenities.map((amenity, index) => (
                <div key={index} className="array-input-group">
                  <input
                    type="text" 
                    value={amenity}
                    onChange={(e) => updateAmenity(index, e.target.value)}
                    className="form-input amenity-input" 
                    placeholder="Enter amenity (e.g., Projector, Whiteboard)..."
                    disabled={submitting}
                  />
                  {formData.amenities.length > 1 && (
                    <button
                      type="button" 
                      onClick={() => removeAmenity(index)}
                      className="btn btn-sm btn-error remove-amenity-btn" 
                      disabled={submitting}
                      title="Remove amenity"
                    >
                      <i className="fas fa-times"></i>
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button" 
                onClick={addAmenity}
                className="btn btn-sm btn-outline add-amenity-btn" 
                disabled={submitting}
              >
                <i className="fas fa-plus"></i>
                Add Amenity
              </button>
              <small className="form-hint">
                Add features and equipment available in this room.
              </small>
            </div>

            {/* Safe Button Block - Room Form */}
            <div className="form-actions room-form-actions">
              <button 
                type="button" 
                onClick={() => setShowRoomModal(false)} 
                className="btn btn-outline cancel-btn"
                disabled={submitting}
              >
                <i className="fas fa-times"></i>
                Cancel
              </button>
              <button 
                type="submit" 
                className="btn btn-accent submit-btn" 
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <div className="loading-spinner"></div>
                    Saving...
                  </>
                ) : (
                  <>
                    <i className={`fas fa-${selectedRoom ? 'save' : 'plus'}`}></i>
                    {selectedRoom ? 'Update Room' : 'Create Room'}
                  </>
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default ManageRooms;
