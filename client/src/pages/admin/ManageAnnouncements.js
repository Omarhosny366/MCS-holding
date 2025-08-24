import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import Header from '../../components/Layout/Header';
import Footer from '../../components/Layout/Footer';
import Modal from '../../components/Common/Modal';
import Loading from '../../components/Common/Loading';
import DepartmentFilter from '../../components/Common/DepartmentFilter';
import './ManageAnnouncements.css';

const ManageAnnouncements = () => {
  const [announcements, setAnnouncements] = useState([]);
  const [filteredAnnouncements, setFilteredAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [formData, setFormData] = useState({
    title: '',
    content: '',
    priority: 'normal',
    status: 'draft',
    sendNotification: false,
    scheduledDate: '',
    expiryDate: '',
    targetAudience: { type: 'all' }
  });

  const [notificationAudience, setNotificationAudience] = useState({ type: 'all' });

  // Load announcements from real API
  const loadAnnouncements = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('adminToken');
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      const response = await fetch(`${apiUrl}/announcements/admin/list?limit=50`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      
      if (response.ok) {
        const data = await response.json();
        const announcementsData = data.data?.announcements || [];
        setAnnouncements(announcementsData);
        setFilteredAnnouncements(announcementsData);
      } else {
        console.error('Failed to load announcements');
        setAnnouncements([]);
        setFilteredAnnouncements([]);
      }
    } catch (error) {
      console.error('Error loading announcements:', error);
      setAnnouncements([]);
      setFilteredAnnouncements([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnnouncements();
  }, []);

  // Filter announcements
  useEffect(() => {
    let filtered = announcements;
    if (filterStatus !== 'all') {
      filtered = filtered.filter(announcement => announcement.status === filterStatus);
    }
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      filtered = filtered.filter(announcement =>
        (announcement.title || '').toLowerCase().includes(searchLower) ||
        (announcement.content || '').toLowerCase().includes(searchLower) ||
        (announcement.author?.name || announcement.author || '').toLowerCase().includes(searchLower)
      );
    }
    setFilteredAnnouncements(filtered);
  }, [announcements, filterStatus, searchTerm]);

  const resetForm = () => {
    setFormData({
      title: '',
      content: '',
      priority: 'normal',
      status: 'draft',
      sendNotification: false,
      scheduledDate: '',
      expiryDate: '',
      targetAudience: { type: 'all' }
    });
  };

  const handleInputChange = useCallback((e) => {
    const { name, value, type, checked } = e.target;
    const newValue = type === 'checkbox' ? checked : value;
    setFormData(prev => ({ ...prev, [name]: newValue }));
  }, []);

  const handleAudienceChange = useCallback((audience) => {
    setFormData(prev => ({ ...prev, targetAudience: audience }));
  }, []);

  const handleCancelModal = () => {
    setShowCreateModal(false);
    setShowEditModal(false);
    resetForm();
  };

  const handleCancelDelete = () => {
    setShowDeleteModal(false);
  };

  const handleCreateAnnouncement = () => {
    resetForm();
    setShowCreateModal(true);
  };

  // Safe date conversion for form inputs
  const formatDateForInput = (dateValue) => {
    if (!dateValue) return '';
    
    try {
      const date = dateValue instanceof Date ? dateValue : new Date(dateValue);
      if (isNaN(date.getTime())) return '';
      
      return date.toISOString().split('T')[0];
    } catch (error) {
      console.error('Error formatting date for input:', error);
      return '';
    }
  };

  const handleEditAnnouncement = (announcement) => {
    setSelectedAnnouncement(announcement);
    setFormData({
      title: announcement.title || '',
      content: announcement.content || '',
      priority: announcement.priority || 'normal',
      status: announcement.status || 'draft',
      sendNotification: announcement.sendNotification || false,
      scheduledDate: formatDateForInput(announcement.scheduledDate),
      expiryDate: formatDateForInput(announcement.expiryDate),
      targetAudience: announcement.targetAudience || { type: 'all' }
    });
    setShowEditModal(true);
  };

  const handleDeleteAnnouncement = (announcement) => {
    setSelectedAnnouncement(announcement);
    setShowDeleteModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    
    try {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        alert('Authentication required. Please log in.');
        return;
      }

      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      
      if (showCreateModal) {
        // Create new announcement
        const response = await fetch(`${apiUrl}/announcements`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            title: formData.title,
            content: formData.content,
            category: 'general',
            priority: formData.priority,
            targetAudience: formData.targetAudience,
            tags: [],
            scheduledDate: formData.scheduledDate ? new Date(formData.scheduledDate) : null,
            expiryDate: formData.expiryDate ? new Date(formData.expiryDate) : null
          })
        });

        if (response.ok) {
          alert('Announcement created successfully!');
          setShowCreateModal(false);
          loadAnnouncements(); // Reload the list
        } else {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to create announcement');
        }
      } else if (showEditModal) {
        // Update existing announcement
        const response = await fetch(`${apiUrl}/announcements/${selectedAnnouncement.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            title: formData.title,
            content: formData.content,
            priority: formData.priority,
            status: formData.status,
            scheduledDate: formData.scheduledDate ? new Date(formData.scheduledDate) : null,
            expiryDate: formData.expiryDate ? new Date(formData.expiryDate) : null
          })
        });

        if (response.ok) {
          alert('Announcement updated successfully!');
          setShowEditModal(false);
          setSelectedAnnouncement(null);
          loadAnnouncements(); // Reload the list
        } else {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to update announcement');
        }
      }
      
      resetForm();
    } catch (error) {
      console.error('Error saving announcement:', error);
      alert(`Error saving announcement: ${error.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    setSubmitting(true);
    try {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        alert('Authentication required. Please log in.');
        return;
      }

      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      const response = await fetch(`${apiUrl}/announcements/${selectedAnnouncement.id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        setAnnouncements(prev => prev.filter(a => a.id !== selectedAnnouncement.id));
        setShowDeleteModal(false);
        setSelectedAnnouncement(null);
        alert('Announcement deleted successfully!');
        loadAnnouncements(); // Reload the list
      } else {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete announcement');
      }
    } catch (error) {
      console.error('Error deleting announcement:', error);
      alert(`Error deleting announcement: ${error.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const sendCustomNotification = async (notificationPayload) => {
    try {
      const token = localStorage.getItem('adminToken') || localStorage.getItem('token');
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      
      const response = await fetch(`${apiUrl}/notifications/admin/broadcast`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(notificationPayload)
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          alert('Notification sent successfully!');
        } else {
          throw new Error(data.message || 'Failed to send notification');
        }
      } else {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Network error occurred');
      }
    } catch (error) {
      console.error('Notification error:', error);
      throw error; // Re-throw to be handled by NotificationCard
    }
  };

  const handleNotificationClick = (announcement) => {
    setSelectedAnnouncement(announcement);
    setNotificationAudience({ type: 'all' }); // Reset to default
    setShowNotificationModal(true);
  };

  const sendNotificationWithAudience = async () => {
    if (!selectedAnnouncement) return;
    
    setSubmitting(true);
    try {
      await sendCustomNotification({
        title: `📢 ${selectedAnnouncement.title}`,
        message: selectedAnnouncement.content,
        type: 'announcement',
        emailEnabled: true,
        priority: selectedAnnouncement.priority || 'normal',
        targetAudience: notificationAudience
      });
      alert('Push notification sent successfully!');
      setShowNotificationModal(false);
      setSelectedAnnouncement(null);
    } catch (error) {
      alert('Error sending notification: ' + error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'published': return 'success';
      case 'draft': return 'secondary';
      case 'scheduled': return 'warning';
      case 'expired': return 'error';
      default: return 'secondary';
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'high': return 'error';
      case 'normal': return 'secondary';
      case 'low': return 'info';
      default: return 'secondary';
    }
  };

  // Safe date formatting function
  const formatDate = (dateValue) => {
    if (!dateValue) return 'N/A';
    
    // Handle both Date objects and string dates
    const date = dateValue instanceof Date ? dateValue : new Date(dateValue);
    
    // Check if date is valid
    if (isNaN(date.getTime())) {
      return 'Invalid Date';
    }
    
    return date.toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="manage-announcements">
        <Header />
        <Loading text="Loading announcements..." />
        <Footer />
      </div>
    );
  }

  return (
    <div className="manage-announcements">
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
                  <span>Manage Announcements</span>
                </div>
                <h1 className="page-title">
                  <i className="fas fa-bullhorn"></i>
                  Manage Announcements
                </h1>
                <p className="page-subtitle">
                  Create, edit, and manage company announcements with push notifications
                </p>
              </div>
              <div className="header-actions">
                <button
                  onClick={handleCreateAnnouncement}
                  className="btn btn-accent"
                  disabled={submitting}
                >
                  <i className="fas fa-plus"></i>
                  Create Announcement
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="admin-filters">
          <div className="container">
            <div className="filter-controls">
              <div className="search-section">
                <div className="search-box">
                  <i className="fas fa-search"></i>
                  <input
                    type="text"
                    placeholder="Search announcements by title, content, or author..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="search-input"
                    autoComplete="off"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      className="clear-search"
                      title="Clear search"
                    >
                      <i className="fas fa-times"></i>
                    </button>
                  )}
                </div>
              </div>
              <div className="filter-section">
                <label className="filter-label">Status:</label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="filter-select"
                >
                  <option value="all">All Status</option>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="scheduled">Scheduled</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        <section className="admin-content">
          <div className="container">
            <div className="content-header">
              <h2>Announcements ({filteredAnnouncements.length})</h2>
            </div>

            {filteredAnnouncements.length > 0 ? (
              <div className="announcements-list">
                {filteredAnnouncements.map((announcement) => (
                  <div key={announcement.id} className="announcement-item">
                    <div className="announcement-header">
                      <div className="announcement-meta">
                        <h3 className="announcement-title">{announcement.title || 'Untitled Announcement'}</h3>
                        <div className="announcement-badges">
                          <span className={`badge badge-${getStatusColor(announcement.status || 'draft')}`}>
                            {(announcement.status || 'draft').charAt(0).toUpperCase() + (announcement.status || 'draft').slice(1)}
                          </span>
                          <span className={`badge badge-${getPriorityColor(announcement.priority || 'normal')}`}>
                            {(announcement.priority || 'normal').charAt(0).toUpperCase() + (announcement.priority || 'normal').slice(1)} Priority
                          </span>
                        </div>
                      </div>
                      <div className="announcement-actions">
                        {announcement.status === 'published' && (
                          <button
                            onClick={() => handleNotificationClick(announcement)}
                            className="btn btn-sm btn-secondary"
                            disabled={submitting}
                            title="Send Push Notification"
                          >
                            <i className="fas fa-bell"></i>
                          </button>
                        )}
                        <button
                          onClick={() => handleEditAnnouncement(announcement)}
                          className="btn btn-sm btn-outline"
                          disabled={submitting}
                        >
                          <i className="fas fa-edit"></i>
                        </button>
                        <button
                          onClick={() => handleDeleteAnnouncement(announcement)}
                          className="btn btn-sm btn-error"
                          disabled={submitting}
                        >
                          <i className="fas fa-trash"></i>
                        </button>
                      </div>
                    </div>

                    <p className="announcement-content">{announcement.content || 'No content available.'}</p>

                    <div className="announcement-footer">
                      <div className="announcement-info">
                        <span><i className="fas fa-user"></i> {announcement.author?.name || announcement.author || 'Unknown Author'}</span>
                        <span><i className="fas fa-calendar"></i> {formatDate(announcement.createdAt)}</span>
                        {announcement.scheduledDate && (
                          <span><i className="fas fa-clock"></i> Scheduled: {formatDate(announcement.scheduledDate)}</span>
                        )}
                      </div>
                      <div className="announcement-stats">
                        <span><i className="fas fa-eye"></i> {announcement.views || 0} views</span>
                        <span><i className="fas fa-heart"></i> {announcement.reactions || 0} reactions</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="no-announcements">
                <div className="no-content-icon">
                  <i className="fas fa-bullhorn"></i>
                </div>
                <h3>No Announcements Found</h3>
                <p>Create your first announcement or adjust your search criteria.</p>
                <button onClick={handleCreateAnnouncement} className="btn btn-accent">
                  <i className="fas fa-plus"></i>
                  Create Announcement
                </button>
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />

      {/* Modals */}
      {(showCreateModal || showEditModal) && (
        <Modal
          isOpen={showCreateModal || showEditModal}
          onClose={() => {
            if (!submitting) {
              setShowCreateModal(false);
              setShowEditModal(false);
              resetForm();
            }
          }}
          title={showCreateModal ? 'Create Announcement' : 'Edit Announcement'}
          size="large"
        >
          <form onSubmit={handleSubmit} className="announcement-form">
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="title" className="form-label required">
                  <i className="fas fa-heading"></i>
                  Announcement Title
                </label>
                <input
                  type="text"
                  id="title" 
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  className="form-input"
                  placeholder="Enter announcement title..." 
                  autoComplete="off"
                  required 
                  disabled={submitting}
                />
                <small className="form-hint">
                  Enter your announcement title clearly and concisely.
                </small>
              </div>
              <div className="form-group">
                <label htmlFor="priority" className="form-label">
                  <i className="fas fa-flag"></i>
                  Priority Level
                </label>
                <select
                  id="priority" 
                  name="priority" 
                  value={formData.priority}
                  onChange={handleInputChange} 
                  className="form-select" 
                  disabled={submitting}
                >
                  <option value="low">🟢 Low Priority</option>
                  <option value="normal">🟡 Normal Priority</option>
                  <option value="high">🔴 High Priority</option>
                </select>
                <small className="form-hint">
                  High priority announcements get more visibility
                </small>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="content" className="form-label required">
                <i className="fas fa-align-left"></i>
                Announcement Content
              </label>
              <textarea
                id="content" 
                name="content"
                value={formData.content}
                onChange={handleInputChange}
                className="form-textarea"
                placeholder="Write your announcement content here..." 
                rows="8" 
                autoComplete="off"
                required 
                disabled={submitting}
                spellCheck="true"
              />
              <small className="form-hint">
                Write your announcement content. You can include multiple paragraphs and use line breaks as needed.
              </small>
            </div>

            <div className="form-group">
              <label className="checkbox-label">
                <input
                  type="checkbox" 
                  name="sendNotification"
                  checked={formData.sendNotification}
                  onChange={handleInputChange} 
                  className="form-checkbox" 
                  disabled={submitting}
                />
                <span className="checkmark"></span>
                <span className="checkbox-text">
                  Send push notification when published
                  {formData.sendNotification && <span style={{ color: '#059669', marginLeft: '8px' }}>(✓ Enabled)</span>}
                </span>
              </label>
            </div>

            {/* Department/Audience Filter - shown when notification is enabled */}
            {formData.sendNotification && (
              <div className="form-group">
                <label className="form-label">
                  <i className="fas fa-users"></i>
                  Target Audience
                </label>
                <DepartmentFilter
                  selectedAudience={formData.targetAudience}
                  onAudienceChange={handleAudienceChange}
                  disabled={submitting}
                  compact={true}
                  showLabel={false}
                />
              </div>
            )}

            {/* Safe Button Block - Create/Edit Form */}
            <div className="form-actions create-edit-actions">
              <button
                type="button"
                onClick={handleCancelModal}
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
                    {showCreateModal ? 'Creating...' : 'Updating...'}
                  </>
                ) : (
                  <>
                    <i className={`fas fa-${showCreateModal ? 'plus' : 'save'}`}></i>
                    {showCreateModal ? 'Create Announcement' : 'Update Announcement'}
                  </>
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showDeleteModal && (
        <Modal
          isOpen={showDeleteModal}
          onClose={() => !submitting && setShowDeleteModal(false)}
          title="Delete Announcement"
        >
          <div className="delete-confirmation">
            <div className="delete-icon">
              <i className="fas fa-exclamation-triangle"></i>
            </div>
            <h3>Are you sure?</h3>
            <p>This will permanently delete "<strong>{selectedAnnouncement?.title || 'this announcement'}</strong>". This action cannot be undone.</p>
            {/* Safe Button Block - Delete Confirmation */}
            <div className="form-actions delete-actions">
              <button 
                onClick={handleCancelDelete} 
                className="btn btn-outline cancel-btn" 
                disabled={submitting}
              >
                <i className="fas fa-times"></i>
                Cancel
              </button>
              <button 
                onClick={confirmDelete} 
                className="btn btn-error delete-btn" 
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <div className="loading-spinner"></div>
                    Deleting...
                  </>
                ) : (
                  <>
                    <i className="fas fa-trash"></i>
                    Delete Announcement
                  </>
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Notification Audience Selection Modal */}
      {showNotificationModal && selectedAnnouncement && (
        <Modal
          isOpen={showNotificationModal}
          onClose={() => !submitting && setShowNotificationModal(false)}
          title="Select Notification Audience"
          size="medium"
        >
          <div className="notification-audience-modal">
            <div className="announcement-preview">
              <h3 className="preview-title">
                <i className="fas fa-bullhorn"></i>
                Announcement: {selectedAnnouncement.title}
              </h3>
              <div className="preview-content">
                <p>{selectedAnnouncement.content?.substring(0, 150)}{selectedAnnouncement.content?.length > 150 ? '...' : ''}</p>
              </div>
              <div className="preview-meta">
                <span className={`badge badge-${getPriorityColor(selectedAnnouncement.priority || 'normal')}`}>
                  {(selectedAnnouncement.priority || 'normal').charAt(0).toUpperCase() + (selectedAnnouncement.priority || 'normal').slice(1)} Priority
                </span>
              </div>
            </div>

            <div className="audience-selection">
              <h4 className="section-title">
                <i className="fas fa-users"></i>
                Who should receive this notification?
              </h4>
              <DepartmentFilter
                selectedAudience={notificationAudience}
                onAudienceChange={setNotificationAudience}
                disabled={submitting}
                showLabel={false}
                compact={false}
              />
            </div>

            <div className="notification-preview">
              <h4 className="section-title">
                <i className="fas fa-eye"></i>
                Notification Preview
              </h4>
              <div className="notification-card-preview">
                <div className="preview-notification">
                  <div className="notification-icon">
                    <i className="fas fa-bullhorn"></i>
                  </div>
                  <div className="notification-content">
                    <div className="notification-title">
                      📢 {selectedAnnouncement.title}
                    </div>
                    <div className="notification-message">
                      {selectedAnnouncement.content}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Safe Button Block - Notification Actions */}
            <div className="modal-actions notification-actions">
              <button
                type="button"
                onClick={() => setShowNotificationModal(false)}
                className="btn btn-outline cancel-btn"
                disabled={submitting}
              >
                <i className="fas fa-times"></i>
                Cancel
              </button>
              <button
                type="button"
                onClick={sendNotificationWithAudience}
                className="btn btn-accent send-btn"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <div className="loading-spinner"></div>
                    Sending...
                  </>
                ) : (
                  <>
                    <i className="fas fa-paper-plane"></i>
                    Send Notification
                  </>
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default ManageAnnouncements;
