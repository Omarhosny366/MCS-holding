import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import Header from '../../components/Layout/Header';
import Footer from '../../components/Layout/Footer';
import Modal from '../../components/Common/Modal';
import Loading from '../../components/Common/Loading';
import './ManagePhotos.css';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';

const ManagePhotos = () => {
  const [photos, setPhotos] = useState([]);
  const [filteredPhotos, setFilteredPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [editData, setEditData] = useState({
    title: '',
    description: '',
    tags: '',
    category: 'slideshow'
  });
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [uploadData, setUploadData] = useState({
    files: [],
    title: '',
    description: '',
    tags: '',
    category: 'slideshow'
  });

  const resetForm = () => {
    setUploadData({
      files: [],
      title: '',
      description: '',
      tags: '',
      category: 'slideshow'
    });
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setUploadData(prev => ({ ...prev, [name]: value }));
  };

  // Load photos from real API
  useEffect(() => {
    const loadPhotos = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem('adminToken');
        const response = await fetch(`${API_BASE_URL}/s3-images?category=all`, {
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        
        if (response.ok) {
          const data = await response.json();
          const photosData = (data.data?.photos || []).map(photo => ({
            ...photo,
            id: photo._id || photo.id,
            // Ensure proper image URLs
            imageUrl: photo.imageUrl || `${API_BASE_URL}/photos/file/${photo.filename}`,
            thumbnailUrl: photo.thumbnailUrl || `${API_BASE_URL}/photos/thumbnail/thumb_${photo.filename}`,
            status: photo.isActive ? 'active' : 'inactive',
            uploadDate: photo.createdAt || photo.uploadDate,
            views: photo.analytics?.views || 0,
            likes: photo.analytics?.likes || 0,
            order: photo.displayOrder || 0
          }));
          setPhotos(photosData);
          setFilteredPhotos(photosData);
        } else {
          console.error('Failed to load photos');
          setPhotos([]);
          setFilteredPhotos([]);
        }
      } catch (error) {
        console.error('Error loading photos:', error);
        setPhotos([]);
        setFilteredPhotos([]);
      } finally {
        setLoading(false);
      }
    };

    loadPhotos();
  }, []);

  // Filter and search photos
  useEffect(() => {
    let filtered = photos;
    if (filterStatus !== 'all') {
      filtered = filtered.filter(photo => photo.status === filterStatus);
    }
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      filtered = filtered.filter(photo =>
        (photo.title || '').toLowerCase().includes(searchLower) ||
        (photo.description || '').toLowerCase().includes(searchLower) ||
        (photo.tags && photo.tags.some(tag => tag.toLowerCase().includes(searchLower)))
      );
    }
    setFilteredPhotos(filtered);
  }, [photos, filterStatus, searchTerm]);

  const handleUploadFiles = () => {
    resetForm();
    setShowUploadModal(true);
  };

  const handleFileChange = (e) => {
    console.log('File change triggered:', e.target.files);
    const files = Array.from(e.target.files);
    setUploadData(prev => ({ ...prev, files }));
  };

  const handleCancelUpload = () => {
    setShowUploadModal(false);
  };

  const handleCancelDelete = () => {
    setShowDeleteModal(false);
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    setUploading(true);
    
    try {
      if (!uploadData.files.length) {
        alert('Please select at least one file to upload');
        return;
      }

      const token = localStorage.getItem('adminToken');
      console.log('🔐 Token found:', !!token, token ? 'Length: ' + token.length : 'No token');
      console.log('🌐 API URL:', `${API_BASE_URL}/photos`);
      if (!token) {
        if (window.showNotification) {
          window.showNotification('Please log in to upload photos', 'error');
        } else {
          alert('Please log in to upload photos');
        }
        return;
      }

      const formData = new FormData();
      
      // Add files to FormData (S3 endpoint expects 'images' field name)
      uploadData.files.forEach(file => {
        formData.append('images', file);
      });
      
      // Get values from state
      const title = uploadData.title?.trim() || '';
      const description = uploadData.description?.trim() || '';
      const tags = uploadData.tags?.trim() || '';
      const category = uploadData.category || 'slideshow';

      // Add metadata
      formData.append('title', title || uploadData.files[0]?.name?.replace(/\.[^/.]+$/, '') || 'Untitled');
      formData.append('description', description || '');
      formData.append('category', category);
      formData.append('tags', tags);

      console.log('📤 Starting S3 upload request...');
      const response = await fetch(`${API_BASE_URL}/s3-images/upload-multiple`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      console.log('📥 Response status:', response.status, response.statusText);
      const result = await response.json();
      console.log('📊 Upload response:', result);

      if (response.ok && result.success) {
        // Add new photos to the list
        const newPhotos = result.data?.photos || [];
        setPhotos(prev => [...prev, ...newPhotos]);
        setFilteredPhotos(prev => [...prev, ...newPhotos]);
        
        // Show success notification
        if (window.showNotification) {
          window.showNotification(`${newPhotos.length} photo(s) uploaded successfully!`, 'success');
        } else {
          alert(`${newPhotos.length} photo(s) uploaded successfully!`);
        }
        
        // Reset form and close modal
        setUploadData({ files: [], title: '', description: '', tags: '', category: 'slideshow' });
        setShowUploadModal(false);
      } else {
        throw new Error(result.message || 'Upload failed');
      }
      
    } catch (error) {
      console.error('Upload error:', error);
      // Show error notification
      if (window.showNotification) {
        window.showNotification(`Error uploading photos: ${error.message}`, 'error');
      } else {
        alert(`Error uploading photos: ${error.message}`);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleEditPhoto = (photo) => {
    setSelectedPhoto(photo);
    setEditData({
      title: photo.title || '',
      description: photo.description || '',
      tags: (photo.tags && photo.tags.length > 0) ? photo.tags.join(', ') : '',
      category: photo.category || 'slideshow'
    });
    setShowEditModal(true);
  };

  const handleEditInputChange = (e) => {
    const { name, value } = e.target;
    setEditData(prev => ({ ...prev, [name]: value }));
  };

  const handleCancelEdit = () => {
    setShowEditModal(false);
    setSelectedPhoto(null);
    setEditData({
      title: '',
      description: '',
      tags: '',
      category: 'slideshow'
    });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setUploading(true);
    
    try {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        alert('Please log in to edit photos');
        return;
      }

      const updateData = {
        title: editData.title.trim() || 'Untitled',
        description: editData.description.trim(),
        tags: editData.tags.trim() ? editData.tags.split(',').map(tag => tag.trim()) : [],
        category: editData.category
      };

      const response = await fetch(`${API_BASE_URL}/s3-images/${selectedPhoto._id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updateData)
      });

      const result = await response.json();

      if (response.ok && result.success) {
        // Update photo in local state
        const updatedPhoto = { ...selectedPhoto, ...updateData };
        setPhotos(prev => prev.map(p => p._id === selectedPhoto._id ? updatedPhoto : p));
        setFilteredPhotos(prev => prev.map(p => p._id === selectedPhoto._id ? updatedPhoto : p));
        
        // Show success notification
        if (window.showNotification) {
          window.showNotification('Photo updated successfully!', 'success');
        } else {
          alert('Photo updated successfully!');
        }
        
        // Close modal and reset
        setShowEditModal(false);
        setSelectedPhoto(null);
        setEditData({ title: '', description: '', tags: '', category: 'slideshow' });
      } else {
        throw new Error(result.message || 'Update failed');
      }
      
    } catch (error) {
      console.error('Edit error:', error);
      // Show error notification
      if (window.showNotification) {
        window.showNotification(`Error updating photo: ${error.message}`, 'error');
      } else {
        alert(`Error updating photo: ${error.message}`);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDeletePhoto = (photo) => {
    setSelectedPhoto(photo);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    setUploading(true);
    try {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        alert('Please log in to delete photos');
        return;
      }

      const response = await fetch(`${API_BASE_URL}/s3-images/${selectedPhoto._id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      const result = await response.json();

      if (response.ok && result.success) {
        setPhotos(prev => prev.filter(p => p._id !== selectedPhoto._id));
        setFilteredPhotos(prev => prev.filter(p => p._id !== selectedPhoto._id));
        setShowDeleteModal(false);
        setSelectedPhoto(null);
        // Show success notification
        if (window.showNotification) {
          window.showNotification('Photo deleted successfully!', 'success');
        } else {
          alert('Photo deleted successfully!');
        }
      } else {
        throw new Error(result.message || 'Delete failed');
      }
    } catch (error) {
      console.error('Delete error:', error);
      // Show error notification
      if (window.showNotification) {
        window.showNotification(`Error deleting photo: ${error.message}`, 'error');
      } else {
        alert(`Error deleting photo: ${error.message}`);
      }
    } finally {
      setUploading(false);
    }
  };

  const togglePhotoStatus = async (photo) => {
    const newStatus = photo.status === 'active' ? 'inactive' : 'active';
    setPhotos(prev => prev.map(p => p.id === photo.id ? { ...p, status: newStatus } : p));
    alert(`Photo ${newStatus === 'active' ? 'activated' : 'deactivated'} successfully!`);
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getStatusColor = (status) => status === 'active' ? 'success' : 'secondary';

  if (loading) {
    return (
      <div className="manage-photos">
        <Header />
        <Loading text="Loading photos..." />
        <Footer />
      </div>
    );
  }

  return (
    <div className="manage-photos">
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
                  <span>Manage Photos</span>
                </div>
                <h1 className="page-title">
                  <i className="fas fa-images"></i>
                  Photo Slideshow Management
                </h1>
                <p className="page-subtitle">
                  Upload, organize, and manage photos for the homepage slideshow
                </p>
              </div>
              <div className="header-actions">
                <button onClick={handleUploadFiles} className="btn btn-accent" disabled={uploading}>
                  <i className="fas fa-plus"></i>
                  Upload Photos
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
                    type="text" placeholder="Search photos..." value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)} className="search-input"
                  />
                </div>
              </div>
              <div className="filter-section">
                <label className="filter-label">Status:</label>
                <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="filter-select">
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        <section className="admin-content">
          <div className="container">
            <div className="content-header">
              <h2>Photos ({filteredPhotos.length})</h2>
              <p className="content-description">Drag and drop photos to reorder them in the slideshow</p>
            </div>

            {filteredPhotos.length > 0 ? (
              <div className="photos-grid">
                {filteredPhotos.map((photo) => (
                  <div key={photo.id} className="photo-item">
                    <div className="photo-image">
                      <img 
                        src={photo.thumbnailUrl || 
                             `${API_BASE_URL}/photos/thumbnail/thumb_${photo.filename}` ||
                             `${API_BASE_URL}/photos/${photo._id}/image`} 
                        alt={photo.title}
                        onError={(e) => {
                          // Fallback to main image if thumbnail fails
                          e.target.src = photo.imageUrl || `${API_BASE_URL}/photos/file/${photo.filename}`;
                        }}
                      />
                      <div className="photo-overlay">
                        <div className="photo-actions">
                          <button
                            onClick={() => togglePhotoStatus(photo)}
                            className={`btn btn-sm ${photo.status === 'active' ? 'btn-warning' : 'btn-success'}`}
                            title={photo.status === 'active' ? 'Deactivate' : 'Activate'}
                          >
                            <i className={`fas fa-${photo.status === 'active' ? 'eye-slash' : 'eye'}`}></i>
                          </button>
                          <button onClick={() => handleEditPhoto(photo)} className="btn btn-sm btn-outline" title="Edit">
                            <i className="fas fa-edit"></i>
                          </button>
                          <button onClick={() => handleDeletePhoto(photo)} className="btn btn-sm btn-error" title="Delete">
                            <i className="fas fa-trash"></i>
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="photo-info">
                      <div className="photo-header">
                        <h3 className="photo-title">{photo.title}</h3>
                        <span className={`badge badge-${getStatusColor(photo.status)}`}>
                          {photo.status.charAt(0).toUpperCase() + photo.status.slice(1)}
                        </span>
                      </div>

                      <p className="photo-description">{photo.description}</p>

                      <div className="photo-meta">
                        <div className="meta-item">
                          <i className="fas fa-folder"></i>
                          <span>{photo.category}</span>
                        </div>
                        <div className="meta-item">
                          <i className="fas fa-file-image"></i>
                          <span>{formatFileSize(photo.size || 0)}</span>
                        </div>
                        <div className="meta-item">
                          <i className="fas fa-calendar"></i>
                          <span>{photo.uploadDate ? new Date(photo.uploadDate).toLocaleDateString() : 'Unknown date'}</span>
                        </div>
                      </div>

                      <div className="photo-tags">
                        {photo.tags && photo.tags.length > 0 ? photo.tags.map((tag, index) => (
                          <span key={index} className="tag">{tag}</span>
                        )) : <span className="tag">No tags</span>}
                      </div>

                      <div className="photo-stats">
                        <span><i className="fas fa-eye"></i> {photo.views || 0}</span>
                        <span><i className="fas fa-heart"></i> {photo.likes || 0}</span>
                        <span><i className="fas fa-sort"></i> Order: {photo.order || 0}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="no-photos">
                <div className="no-content-icon">
                  <i className="fas fa-images"></i>
                </div>
                <h3>No Photos Found</h3>
                <p>Upload your first photo or adjust your search criteria.</p>
                <button onClick={handleUploadFiles} className="btn btn-accent">
                  <i className="fas fa-plus"></i>
                  Upload Photos
                </button>
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />

      {/* Upload Modal */}
      {showUploadModal && (
        <Modal
          isOpen={showUploadModal}
          onClose={() => !uploading && setShowUploadModal(false)}
          title="Upload Photos"
          size="large"
        >
          <form onSubmit={handleUploadSubmit} className="photo-form">
            <div className="form-group">
              <label htmlFor="files" className="form-label required">Select Photos</label>
              <input
                type="file" id="files" multiple accept="image/*" onChange={handleFileChange}
                className="file-input" required disabled={uploading}
              />
              {uploadData.files.length > 0 && (
                <div className="selected-files">
                  {uploadData.files.map((file, index) => (
                    <div key={index} className="file-preview">
                      <span>{file.name}</span>
                      <span>({formatFileSize(file.size)})</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="title" className="form-label">Title (optional)</label>
              <input
                type="text" 
                id="title" 
                name="title" 
                value={uploadData.title}
                onChange={handleInputChange}
                className="form-control"
                placeholder="Photo title (uses filename if empty)" 
                autoComplete="off"
                disabled={uploading}
              />
            </div>

            <div className="form-group">
              <label htmlFor="description" className="form-label">Description</label>
              <textarea
                id="description" 
                name="description" 
                value={uploadData.description}
                onChange={handleInputChange}
                className="form-control form-textarea"
                placeholder="Photo description" 
                rows="3" 
                autoComplete="off"
                disabled={uploading}
              />
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="category" className="form-label">Category</label>
                <select
                  id="category" 
                  name="category" 
                  value={uploadData.category}
                  onChange={handleInputChange}
                  className="form-control" 
                  disabled={uploading}
                >
                  <option value="slideshow">Slideshow</option>
                  <option value="gallery">Gallery</option>
                  <option value="announcement">Announcement</option>
                  <option value="profile">Profile</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="tags" className="form-label">Tags (comma separated)</label>
                <input
                  type="text" 
                  id="tags" 
                  name="tags" 
                  value={uploadData.tags}
                  onChange={handleInputChange}
                  className="form-control"
                  placeholder="tag1, tag2, tag3" 
                  autoComplete="off"
                  disabled={uploading}
                />
              </div>
            </div>

            <div className="form-actions">
              <button type="button" onClick={handleCancelUpload} className="btn btn-outline" disabled={uploading}>
                Cancel
              </button>
              <button type="submit" className="btn btn-accent" disabled={uploading}>
                {uploading ? (
                  <>
                    <div className="loading-spinner"></div>
                    Uploading...
                  </>
                ) : (
                  <>
                    <i className="fas fa-upload"></i>
                    Upload Photos
                  </>
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Edit Modal */}
      {showEditModal && (
        <Modal
          isOpen={showEditModal}
          onClose={() => !uploading && handleCancelEdit()}
          title="Edit Photo"
          size="large"
        >
          <form onSubmit={handleEditSubmit} className="photo-form">
            <div className="form-group">
              <label htmlFor="edit-title" className="form-label">Title</label>
              <input
                type="text" 
                id="edit-title" 
                name="title" 
                value={editData.title}
                onChange={handleEditInputChange}
                className="form-control"
                placeholder="Photo title" 
                autoComplete="off"
                disabled={uploading}
              />
            </div>

            <div className="form-group">
              <label htmlFor="edit-description" className="form-label">Description</label>
              <textarea
                id="edit-description" 
                name="description" 
                value={editData.description}
                onChange={handleEditInputChange}
                className="form-control form-textarea"
                placeholder="Photo description" 
                rows="3" 
                autoComplete="off"
                disabled={uploading}
              />
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="edit-category" className="form-label">Category</label>
                <select
                  id="edit-category" 
                  name="category" 
                  value={editData.category}
                  onChange={handleEditInputChange}
                  className="form-control" 
                  disabled={uploading}
                >
                  <option value="slideshow">Slideshow</option>
                  <option value="gallery">Gallery</option>
                  <option value="announcement">Announcement</option>
                  <option value="profile">Profile</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="edit-tags" className="form-label">Tags (comma separated)</label>
                <input
                  type="text" 
                  id="edit-tags" 
                  name="tags" 
                  value={editData.tags}
                  onChange={handleEditInputChange}
                  className="form-control"
                  placeholder="tag1, tag2, tag3" 
                  autoComplete="off"
                  disabled={uploading}
                />
              </div>
            </div>

            <div className="form-actions">
              <button type="button" onClick={handleCancelEdit} className="btn btn-outline" disabled={uploading}>
                Cancel
              </button>
              <button type="submit" className="btn btn-accent" disabled={uploading}>
                {uploading ? (
                  <>
                    <div className="loading-spinner"></div>
                    Updating...
                  </>
                ) : (
                  <>
                    <i className="fas fa-save"></i>
                    Save Changes
                  </>
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Modal */}
      {showDeleteModal && (
        <Modal
          isOpen={showDeleteModal}
          onClose={() => !uploading && setShowDeleteModal(false)}
          title="Delete Photo"
        >
          <div className="delete-confirmation">
            <div className="delete-icon">
              <i className="fas fa-exclamation-triangle"></i>
            </div>
            <h3>Are you sure?</h3>
            <p>This will permanently delete "<strong>{selectedPhoto?.title}</strong>". This action cannot be undone.</p>
            <div className="form-actions">
              <button onClick={handleCancelDelete} className="btn btn-outline" disabled={uploading}>
                Cancel
              </button>
              <button onClick={confirmDelete} className="btn btn-error" disabled={uploading}>
                {uploading ? (
                  <>
                    <div className="loading-spinner"></div>
                    Deleting...
                  </>
                ) : (
                  <>
                    <i className="fas fa-trash"></i>
                    Delete Photo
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

export default ManagePhotos;
