import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Header from '../../components/Layout/Header';
import Footer from '../../components/Layout/Footer';
import Modal from '../../components/Common/Modal';
import Loading from '../../components/Common/Loading';
import './ManageBenefits.css';

const ManageBenefits = () => {
  const [benefits, setBenefits] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('benefits');
  const [showBenefitModal, setShowBenefitModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [reviewData, setReviewData] = useState({
    decision: '',
    comments: ''
  });

  const [formData, setFormData] = useState({
    title: '', 
    description: '', 
    category: 'health', 
    status: 'active',
    requirements: [''],
    benefitDetails: [''],
    icon: 'fas fa-gift'
  });

  // Load benefits and applications from real API
  const loadData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('adminToken');
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
      
      // Load benefits and applications in parallel
      const [benefitsResponse, applicationsResponse] = await Promise.all([
        fetch(`${apiUrl}/benefits/admin/list`, { headers }),
        fetch(`${apiUrl}/benefits/applications/my`, { headers }) // Using user's applications as placeholder
      ]);
      
      if (benefitsResponse.ok) {
        const benefitsData = await benefitsResponse.json();
        const transformedBenefits = (benefitsData.data?.benefits || []).map(benefit => ({
          id: benefit._id || benefit.id,
          title: benefit.title,
          description: benefit.description,
          category: benefit.category,
          status: benefit.status,
          applicationsCount: benefit.analytics?.totalApplications || 0,
          createdAt: benefit.createdAt,
          createdBy: benefit.createdBy?.name || 'Admin'
        }));
        setBenefits(transformedBenefits);
      } else {
        console.error('Failed to load benefits');
        setBenefits([]);
      }
      
      if (applicationsResponse.ok) {
        const applicationsData = await applicationsResponse.json();
        const transformedApplications = (applicationsData.data?.applications || []).map(app => ({
          id: app._id || app.id,
          applicantName: app.applicant?.name || 'Unknown',
          applicantEmail: app.applicant?.email || '',
          benefitTitle: app.benefit?.title || 'Unknown Benefit',
          status: app.status,
          submittedAt: new Date(app.createdAt)
        }));
        setApplications(transformedApplications);
      } else {
        console.error('Failed to load applications');
        setApplications([]);
      }
      
    } catch (error) {
      console.error('Error loading benefits data:', error);
      setBenefits([]);
      setApplications([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleArrayFieldChange = (field, index, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: prev[field].map((item, i) => i === index ? value : item)
    }));
  };

  const addArrayField = (field) => {
    setFormData(prev => ({
      ...prev,
      [field]: [...prev[field], '']
    }));
  };

  const removeArrayField = (field, index) => {
    if (formData[field].length > 1) {
      setFormData(prev => ({
        ...prev,
        [field]: prev[field].filter((_, i) => i !== index)
      }));
    }
  };

  const resetForm = () => {
    setFormData({ 
      title: '', 
      description: '', 
      category: 'health', 
      status: 'active',
      requirements: [''],
      benefitDetails: [''],
      icon: 'fas fa-gift'
    });
  };

  const handleCreateBenefit = () => {
    resetForm();
    setSelectedItem(null);
    setShowBenefitModal(true);
  };

  const handleEditBenefit = (benefit) => {
    setSelectedItem(benefit);
    setFormData({
      title: benefit.title || '', 
      description: benefit.description || '',
      category: benefit.category || 'health', 
      status: benefit.status || 'active',
      requirements: benefit.requirements && benefit.requirements.length > 0 ? benefit.requirements : [''],
      benefitDetails: benefit.benefitDetails && benefit.benefitDetails.length > 0 ? benefit.benefitDetails : [''],
      icon: benefit.icon || 'fas fa-gift'
    });
    setShowBenefitModal(true);
  };

  const handleSubmitBenefit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    
    try {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        alert('Authentication required. Please log in.');
        return;
      }

      // Get values from form data
      const title = formData.title.trim();
      const description = formData.description.trim();
      const icon = formData.icon;
      const category = formData.category;
      const status = formData.status;

      // Validation
      if (!title) {
        throw new Error('Benefit title is required');
      }

      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      
      if (selectedItem) {
        // Update existing benefit
        // Clean up the form data
        const submitData = {
          title,
          description,
          icon,
          category,
          status,
          requirements: formData.requirements.filter(req => req.trim() !== ''),
          benefitDetails: formData.benefitDetails.filter(detail => detail.trim() !== '')
        };

        const response = await fetch(`${apiUrl}/benefits/admin/${selectedItem.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(submitData)
        });

        if (response.ok) {
          const data = await response.json();
          alert('Benefit updated successfully!');
          setShowBenefitModal(false);
          setSelectedItem(null);
          loadData(); // Reload the list
        } else {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to update benefit');
        }
      } else {
        // Create new benefit
        // Clean up the form data
        const submitData = {
          title,
          description,
          icon,
          category,
          status,
          requirements: formData.requirements.filter(req => req.trim() !== ''),
          benefitDetails: formData.benefitDetails.filter(detail => detail.trim() !== '')
        };

        const response = await fetch(`${apiUrl}/benefits/admin`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(submitData)
        });

        if (response.ok) {
          const data = await response.json();
          alert('Benefit created successfully!');
          setShowBenefitModal(false);
          loadData(); // Reload the list
        } else {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to create benefit');
        }
      }
    } catch (error) {
      console.error('Error saving benefit:', error);
      alert(`Error saving benefit: ${error.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewApplication = (application) => {
    setSelectedApplication(application);
    setReviewData({ decision: '', comments: '' });
    setShowReviewModal(true);
  };

  const submitApplicationReview = async () => {
    if (!reviewData.decision) {
      alert('Please select a decision');
      return;
    }

    setSubmitting(true);
    try {
      const token = localStorage.getItem('adminToken');
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      
      const response = await fetch(`${apiUrl}/benefits/applications/${selectedApplication.id}/review`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          decision: reviewData.decision,
          comments: reviewData.comments
        })
      });

      if (response.ok) {
        // Update local state
        const newStatus = reviewData.decision === 'approve' ? 'approved' : 'rejected';
        setApplications(prev => prev.map(app => 
          app.id === selectedApplication.id 
            ? { ...app, status: newStatus, reviewComments: reviewData.comments }
            : app
        ));
        
        setShowReviewModal(false);
        setSelectedApplication(null);
        
        if (window.showNotification) {
          window.showNotification(
            `Application ${reviewData.decision}d successfully! The applicant has been notified.`, 
            'success'
          );
        } else {
          alert(`Application ${reviewData.decision}d successfully! The applicant has been notified.`);
        }
      } else {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to submit review');
      }
    } catch (error) {
      console.error('Error submitting review:', error);
      if (window.showNotification) {
        window.showNotification(error.message, 'error');
      } else {
        alert('Error submitting review: ' + error.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const updateApplicationStatus = async (application, newStatus) => {
    // Use the new review system for pending applications
    if (application.status === 'pending') {
      handleReviewApplication(application);
      return;
    }

    try {
      setApplications(prev => prev.map(app => 
        app.id === application.id ? { ...app, status: newStatus } : app
      ));
      alert(`Application ${newStatus}!`);
    } catch (error) {
      alert('Error updating application status');
    }
  };

  const getStatusColor = (status) => {
    const colors = { active: 'success', inactive: 'secondary', pending: 'warning', 
                    approved: 'success', rejected: 'error' };
    return colors[status] || 'secondary';
  };

  if (loading) {
    return (
      <div className="manage-benefits">
        <Header />
        <Loading text="Loading benefits..." />
        <Footer />
      </div>
    );
  }

  return (
    <div className="manage-benefits">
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
                  <span>Manage Benefits</span>
                </div>
                <h1 className="page-title">
                  <i className="fas fa-gift"></i>
                  Employee Benefits Management
                </h1>
              </div>
              <div className="header-actions">
                <button onClick={handleCreateBenefit} className="btn btn-accent">
                  <i className="fas fa-plus"></i>
                  Add Benefit
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="admin-tabs">
          <div className="container">
            <div className="tab-navigation">
              <button
                className={`tab-btn ${activeTab === 'benefits' ? 'active' : ''}`}
                onClick={() => setActiveTab('benefits')}
              >
                <i className="fas fa-gift"></i>
                Benefits ({benefits.length})
              </button>
              <button
                className={`tab-btn ${activeTab === 'applications' ? 'active' : ''}`}
                onClick={() => setActiveTab('applications')}
              >
                <i className="fas fa-file-alt"></i>
                Applications ({applications.length})
              </button>
            </div>
          </div>
        </section>

        <section className="admin-content">
          <div className="container">
            {activeTab === 'benefits' ? (
              <div className="benefits-section">
                <div className="content-header">
                  <h2>Employee Benefits ({benefits.length})</h2>
                </div>

                <div className="benefits-grid">
                  {benefits.map((benefit) => (
                    <div key={benefit.id} className="benefit-card">
                      <div className="benefit-header">
                        <span className={`badge badge-${getStatusColor(benefit.status)}`}>
                          {benefit.status}
                        </span>
                        <div className="benefit-actions">
                          <button onClick={() => handleEditBenefit(benefit)} className="btn btn-sm btn-outline">
                            <i className="fas fa-edit"></i>
                          </button>
                        </div>
                      </div>
                      <div className="benefit-content">
                        <h3>{benefit.title}</h3>
                        <p>{benefit.description}</p>
                        <div className="benefit-stats">
                          <span>{benefit.applicationsCount} applications</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="applications-section">
                <div className="content-header">
                  <h2>Benefit Applications ({applications.length})</h2>
                </div>

                <div className="applications-list">
                  {applications.map((application) => (
                    <div key={application.id} className="application-item">
                      <div className="application-header">
                        <div>
                          <h3>{application.applicantName}</h3>
                          <span>{application.benefitTitle}</span>
                        </div>
                        <span className={`badge badge-${getStatusColor(application.status)}`}>
                          {application.status}
                        </span>
                      </div>
                      <div className="application-details">
                        <span>{application.applicantEmail}</span>
                        <span>{application.submittedAt.toLocaleDateString()}</span>
                      </div>
                      <div className="application-actions">
                        {application.status === 'pending' ? (
                          <button
                            onClick={() => handleReviewApplication(application)}
                            className="btn btn-sm btn-primary"
                          >
                            <i className="fas fa-eye"></i>
                            Review Application
                          </button>
                        ) : (
                          <div className="application-status">
                            <span className={`status-indicator ${application.status}`}>
                              <i className={`fas ${application.status === 'approved' ? 'fa-check' : 'fa-times'}`}></i>
                              {application.status}
                            </span>
                            {application.reviewComments && (
                              <small className="review-comments">
                                <i className="fas fa-comment"></i>
                                {application.reviewComments}
                              </small>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />

      {/* Benefit Modal */}
      {showBenefitModal && (
        <Modal
          isOpen={showBenefitModal}
          onClose={() => setShowBenefitModal(false)}
          title={selectedItem ? 'Edit Benefit' : 'Add New Benefit'}
        >
          <form onSubmit={handleSubmitBenefit} className="benefit-form">
            <div className="form-group">
              <label className="form-label required">Benefit Title</label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleInputChange}
                className="form-control"
                placeholder="Enter benefit title"
                required
                disabled={submitting}
              />
            </div>

                          <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  className="form-control"
                  rows="3"
                  disabled={submitting}
                  placeholder="Brief description of the benefit..."
                />
              </div>

              <div className="form-group">
                <label className="form-label">Icon</label>
                <select
                  name="icon"
                  value={formData.icon}
                  onChange={handleInputChange}
                  className="form-control"
                  disabled={submitting}
                >
                  <option value="fas fa-gift">Gift (Default)</option>
                  <option value="fas fa-heartbeat">Health</option>
                  <option value="fas fa-graduation-cap">Education</option>
                  <option value="fas fa-laptop-house">Remote Work</option>
                  <option value="fas fa-home">Family</option>
                  <option value="fas fa-dollar-sign">Financial</option>
                  <option value="fas fa-dumbbell">Fitness</option>
                  <option value="fas fa-car">Transportation</option>
                  <option value="fas fa-shield-alt">Insurance</option>
                  <option value="fas fa-coffee">Perks</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label required">Requirements</label>
                <small className="form-hint">What employees need to qualify for this benefit</small>
                {formData.requirements.map((requirement, index) => (
                  <div key={index} className="array-field">
                    <textarea
                      value={requirement}
                      onChange={(e) => handleArrayFieldChange('requirements', index, e.target.value)}
                      className="form-control"
                      placeholder={`Requirement ${index + 1}...`}
                      rows="2"
                      disabled={submitting}
                    />
                    <div className="array-field-actions">
                      <button
                        type="button"
                        onClick={() => removeArrayField('requirements', index)}
                        className="btn btn-sm btn-outline"
                        disabled={formData.requirements.length === 1 || submitting}
                      >
                        <i className="fas fa-times"></i>
                      </button>
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => addArrayField('requirements')}
                  className="btn btn-sm btn-outline"
                  disabled={submitting}
                >
                  <i className="fas fa-plus"></i>
                  Add Requirement
                </button>
              </div>

              <div className="form-group">
                <label className="form-label required">What You Get</label>
                <small className="form-hint">The specific benefits employees will receive</small>
                {formData.benefitDetails.map((benefit, index) => (
                  <div key={index} className="array-field">
                    <textarea
                      value={benefit}
                      onChange={(e) => handleArrayFieldChange('benefitDetails', index, e.target.value)}
                      className="form-control"
                      placeholder={`Benefit ${index + 1}...`}
                      rows="2"
                      disabled={submitting}
                    />
                    <div className="array-field-actions">
                      <button
                        type="button"
                        onClick={() => removeArrayField('benefitDetails', index)}
                        className="btn btn-sm btn-outline"
                        disabled={formData.benefitDetails.length === 1 || submitting}
                      >
                        <i className="fas fa-times"></i>
                      </button>
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => addArrayField('benefitDetails')}
                  className="btn btn-sm btn-outline"
                  disabled={submitting}
                >
                  <i className="fas fa-plus"></i>
                  Add Benefit Detail
                </button>
              </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Category</label>
                <select
                  name="category"
                  value={formData.category}
                  onChange={handleInputChange}
                  className="form-control"
                  disabled={submitting}
                >
                  <option value="health">Health & Wellness</option>
                  <option value="education">Education & Development</option>
                  <option value="workplace">Workplace Flexibility</option>
                  <option value="family">Family Support</option>
                  <option value="financial">Financial Assistance</option>
                  <option value="wellness">Wellness</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Status</label>
                <select
                  name="status"
                  value={formData.status}
                  onChange={handleInputChange}
                  className="form-control"
                  disabled={submitting}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="form-actions">
              <button type="button" onClick={() => setShowBenefitModal(false)} className="btn btn-outline">
                Cancel
              </button>
              <button type="submit" className="btn btn-accent" disabled={submitting}>
                {submitting ? 'Saving...' : (selectedItem ? 'Update' : 'Create')}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Application Review Modal */}
      {showReviewModal && selectedApplication && (
        <Modal
          isOpen={showReviewModal}
          onClose={() => setShowReviewModal(false)}
          title={`Review Application - ${selectedApplication.benefitTitle}`}
        >
          <div className="application-review-modal">
            {/* Application Details */}
            <div className="application-details-section">
              <h4>Application Details</h4>
              <div className="application-field">
                <span className="application-field-label">Applicant:</span>
                <span className="application-field-value">{selectedApplication.applicantName}</span>
              </div>
              <div className="application-field">
                <span className="application-field-label">Email:</span>
                <span className="application-field-value">{selectedApplication.applicantEmail}</span>
              </div>
              <div className="application-field">
                <span className="application-field-label">Benefit:</span>
                <span className="application-field-value">{selectedApplication.benefitTitle}</span>
              </div>
              <div className="application-field">
                <span className="application-field-label">Submitted:</span>
                <span className="application-field-value">
                  {selectedApplication.submittedAt.toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
              </div>
              <div className="application-field">
                <span className="application-field-label">Current Status:</span>
                <span className={`status-indicator ${selectedApplication.status}`}>
                  {selectedApplication.status}
                </span>
              </div>
            </div>

            {/* Review Form */}
            <div className="review-form">
              <h4>Review Decision</h4>
              
              <div className="form-group">
                <label className="form-label required">Decision</label>
                <select
                  value={reviewData.decision}
                  onChange={(e) => setReviewData(prev => ({ ...prev, decision: e.target.value }))}
                  className="form-control"
                  disabled={submitting}
                >
                  <option value="">Select your decision</option>
                  <option value="approve">Approve Application</option>
                  <option value="reject">Reject Application</option>
                  <option value="request_changes">Request More Information</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label required">Comments</label>
                <textarea
                  value={reviewData.comments}
                  onChange={(e) => setReviewData(prev => ({ ...prev, comments: e.target.value }))}
                  className="form-control"
                  rows="4"
                  placeholder="Please provide comments explaining your decision. This will be sent to the applicant."
                  disabled={submitting}
                  maxLength={500}
                />
                <small className="form-hint">
                  {reviewData.comments.length}/500 characters
                </small>
              </div>

              <div className="review-actions">
                <button
                  type="button"
                  onClick={() => setShowReviewModal(false)}
                  className="btn btn-outline"
                  disabled={submitting}
                >
                  <i className="fas fa-times"></i>
                  Cancel
                </button>
                
                <button
                  type="button"
                  onClick={submitApplicationReview}
                  className={`btn ${
                    reviewData.decision === 'approve' ? 'btn-success' : 
                    reviewData.decision === 'reject' ? 'btn-error' : 'btn-primary'
                  }`}
                  disabled={submitting || !reviewData.decision || !reviewData.comments.trim()}
                >
                  {submitting ? (
                    <>
                      <div className="loading-spinner"></div>
                      Submitting...
                    </>
                  ) : (
                    <>
                      <i className={`fas ${
                        reviewData.decision === 'approve' ? 'fa-check' : 
                        reviewData.decision === 'reject' ? 'fa-times' : 'fa-paper-plane'
                      }`}></i>
                      {reviewData.decision === 'approve' ? 'Approve' : 
                       reviewData.decision === 'reject' ? 'Reject' : 'Submit Review'}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default ManageBenefits;