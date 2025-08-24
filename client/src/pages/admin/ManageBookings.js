import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Header from '../../components/Layout/Header';
import Footer from '../../components/Layout/Footer';
import Loading from '../../components/Common/Loading';
import Modal from '../../components/Common/Modal';
import { apiRequest } from '../../services/api';
import './ManageBookings.css';

const ManageBookings = () => {
  const [bookings, setBookings] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [filter, setFilter] = useState('all'); // all, confirmed, pending, cancelled
  const [searchTerm, setSearchTerm] = useState('');
  const [editForm, setEditForm] = useState({
    status: '',
    title: '',
    description: '',
    startTime: '',
    endTime: ''
  });

  // Load bookings and stats from API
  useEffect(() => {
    loadBookings();
    loadStats();
  }, []);

  const loadBookings = async () => {
    try {
      setLoading(true);
      const response = await apiRequest.get('/bookings');
      setBookings(response.data?.bookings || []);
    } catch (error) {
      console.error('Error loading bookings:', error);
      setBookings([]);
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const response = await apiRequest.get('/bookings/admin/stats');
      setStats(response.data);
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  // Handle booking update
  const handleUpdateBooking = async () => {
    try {
      await apiRequest.put(`/bookings/${selectedBooking._id}`, {
        status: editForm.status,
        'bookingDetails.title': editForm.title,
        'bookingDetails.description': editForm.description,
        'timeSlot.startTime': editForm.startTime,
        'timeSlot.endTime': editForm.endTime
      });
      
      setShowEditModal(false);
      setSelectedBooking(null);
      loadBookings(); // Reload data
      alert('Booking updated successfully!');
    } catch (error) {
      console.error('Error updating booking:', error);
      alert('Failed to update booking. Please try again.');
    }
  };

  // Handle booking deletion
  const handleDeleteBooking = async () => {
    try {
      await apiRequest.delete(`/bookings/${selectedBooking._id}/admin`);
      
      setShowDeleteModal(false);
      setSelectedBooking(null);
      loadBookings(); // Reload data
      alert('Booking deleted successfully!');
    } catch (error) {
      console.error('Error deleting booking:', error);
      alert('Failed to delete booking. Please try again.');
    }
  };

  // Open edit modal
  const openEditModal = (booking) => {
    setSelectedBooking(booking);
    setEditForm({
      status: booking.status,
      title: booking.bookingDetails?.title || '',
      description: booking.bookingDetails?.description || '',
      startTime: booking.timeSlot?.startTime?.slice(0, 16) || '', // Format for datetime-local input
      endTime: booking.timeSlot?.endTime?.slice(0, 16) || ''
    });
    setShowEditModal(true);
  };

  // Open delete confirmation modal
  const openDeleteModal = (booking) => {
    setSelectedBooking(booking);
    setShowDeleteModal(true);
  };

  // Filter bookings
  const filteredBookings = bookings.filter(booking => {
    const matchesFilter = filter === 'all' || booking.status === filter;
    const matchesSearch = !searchTerm || 
      booking.bookingDetails?.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      booking.bookingDetails?.organizer?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      booking.room?.name?.toLowerCase().includes(searchTerm.toLowerCase());
    
    return matchesFilter && matchesSearch;
  });

  // Format date/time for display
  const formatDateTime = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString();
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'confirmed': return 'badge-success';
      case 'pending': return 'badge-warning';
      case 'cancelled': return 'badge-danger';
      default: return 'badge-secondary';
    }
  };

  if (loading) {
    return (
      <div className="manage-bookings">
        <Header />
        <Loading text="Loading bookings..." />
        <Footer />
      </div>
    );
  }

  return (
    <div className="manage-bookings">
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
                  <span>Manage Bookings</span>
                </div>
                <h1 className="page-title">
                  <i className="fas fa-calendar-check"></i>
                  Meeting Bookings Management
                </h1>
              </div>
            </div>
          </div>
        </section>

        {/* Statistics Section */}
        {stats && (
          <section className="stats-section">
            <div className="container">
              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-icon">
                    <i className="fas fa-calendar-check"></i>
                  </div>
                  <div className="stat-content">
                    <h3>{stats.overview?.totalBookings || 0}</h3>
                    <p>Total Bookings</p>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon confirmed">
                    <i className="fas fa-check-circle"></i>
                  </div>
                  <div className="stat-content">
                    <h3>{stats.overview?.confirmedBookings || 0}</h3>
                    <p>Confirmed</p>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon pending">
                    <i className="fas fa-clock"></i>
                  </div>
                  <div className="stat-content">
                    <h3>{stats.overview?.pendingBookings || 0}</h3>
                    <p>Pending</p>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon cancelled">
                    <i className="fas fa-times-circle"></i>
                  </div>
                  <div className="stat-content">
                    <h3>{stats.overview?.cancelledBookings || 0}</h3>
                    <p>Cancelled</p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        <section className="admin-content">
          <div className="container">
            {/* Filters and Search */}
            <div className="content-header">
              <div className="header-left">
                <h2>Bookings ({filteredBookings.length})</h2>
              </div>
              <div className="header-right">
                <div className="filter-group">
                  <select 
                    value={filter} 
                    onChange={(e) => setFilter(e.target.value)}
                    className="filter-select"
                  >
                    <option value="all">All Bookings</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="pending">Pending</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                  
                  <input
                    type="text"
                    placeholder="Search bookings..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="search-input"
                  />
                </div>
              </div>
            </div>

            {/* Bookings Table */}
            <div className="bookings-table-container">
              <table className="bookings-table">
                <thead>
                  <tr>
                    <th>Meeting Title</th>
                    <th>Organizer</th>
                    <th>Room</th>
                    <th>Date & Time</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBookings.map((booking) => (
                    <tr key={booking._id || booking.id}>
                      <td>
                        <strong>{booking.bookingDetails?.title || 'N/A'}</strong>
                        {booking.bookingDetails?.description && (
                          <div className="booking-description">
                            {booking.bookingDetails.description}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="organizer-info">
                          <strong>{booking.bookingDetails?.organizer?.name || 'N/A'}</strong>
                          <div className="organizer-email">
                            {booking.bookingDetails?.organizer?.email || ''}
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="room-info">
                          <strong>{booking.room?.name || 'N/A'}</strong>
                          <div className="room-location">
                            {booking.room?.location?.fullAddress || ''}
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="datetime-info">
                          <div className="start-time">
                            <strong>Start:</strong> {formatDateTime(booking.timeSlot?.startTime)}
                          </div>
                          <div className="end-time">
                            <strong>End:</strong> {formatDateTime(booking.timeSlot?.endTime)}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${getStatusBadgeClass(booking.status)}`}>
                          {booking.status?.charAt(0)?.toUpperCase() + booking.status?.slice(1)}
                        </span>
                      </td>
                      <td>
                        <div className="action-buttons">
                          <button
                            onClick={() => openEditModal(booking)}
                            className="btn btn-edit"
                            title="Edit Booking"
                          >
                            <i className="fas fa-edit"></i>
                          </button>
                          <button
                            onClick={() => openDeleteModal(booking)}
                            className="btn btn-delete"
                            title="Delete Booking"
                          >
                            <i className="fas fa-trash"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filteredBookings.length === 0 && (
                <div className="no-bookings">
                  <i className="fas fa-calendar-times"></i>
                  <p>No bookings found matching your criteria.</p>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Edit Booking Modal */}
      {showEditModal && (
        <Modal
          isOpen={showEditModal}
          onClose={() => setShowEditModal(false)}
          title="Edit Booking"
        >
          <div className="edit-form">
            <div className="form-group">
              <label>Status</label>
              <select
                value={editForm.status}
                onChange={(e) => setEditForm(prev => ({...prev, status: e.target.value}))}
                className="form-control"
              >
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="cancelled">Cancelled</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            <div className="form-group">
              <label>Meeting Title</label>
              <input
                type="text"
                value={editForm.title}
                onChange={(e) => setEditForm(prev => ({...prev, title: e.target.value}))}
                className="form-control"
              />
            </div>

            <div className="form-group">
              <label>Description</label>
              <textarea
                value={editForm.description}
                onChange={(e) => setEditForm(prev => ({...prev, description: e.target.value}))}
                className="form-control"
                rows="3"
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Start Time</label>
                <input
                  type="datetime-local"
                  value={editForm.startTime}
                  onChange={(e) => setEditForm(prev => ({...prev, startTime: e.target.value}))}
                  className="form-control"
                />
              </div>

              <div className="form-group">
                <label>End Time</label>
                <input
                  type="datetime-local"
                  value={editForm.endTime}
                  onChange={(e) => setEditForm(prev => ({...prev, endTime: e.target.value}))}
                  className="form-control"
                />
              </div>
            </div>

            <div className="modal-actions">
              <button onClick={() => setShowEditModal(false)} className="btn btn-secondary">
                Cancel
              </button>
              <button onClick={handleUpdateBooking} className="btn btn-primary">
                Update Booking
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <Modal
          isOpen={showDeleteModal}
          onClose={() => setShowDeleteModal(false)}
          title="Confirm Deletion"
        >
          <div className="delete-confirmation">
            <div className="warning-icon">
              <i className="fas fa-exclamation-triangle"></i>
            </div>
            <p>Are you sure you want to delete this booking?</p>
            <div className="booking-summary">
              <strong>{selectedBooking?.bookingDetails?.title}</strong><br/>
              Organizer: {selectedBooking?.bookingDetails?.organizer?.name}<br/>
              Room: {selectedBooking?.room?.name}<br/>
              Time: {formatDateTime(selectedBooking?.timeSlot?.startTime)}
            </div>
            <p className="warning-text">This action cannot be undone.</p>
            
            <div className="modal-actions">
              <button onClick={() => setShowDeleteModal(false)} className="btn btn-secondary">
                Cancel
              </button>
              <button onClick={handleDeleteBooking} className="btn btn-danger">
                Delete Booking
              </button>
            </div>
          </div>
        </Modal>
      )}

      <Footer />
    </div>
  );
};

export default ManageBookings;