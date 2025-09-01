import React, { useState, useEffect } from 'react';
import Header from '../components/Layout/Header';
import Footer from '../components/Layout/Footer';
import BenefitCard from '../components/Benefits/BenefitCard';
import BenefitForm from '../components/Benefits/BenefitForm';
import Modal from '../components/Common/Modal';
import Loading from '../components/Common/Loading';
import { useNotify } from '../hooks/useNotify';
import './Benefits.css';

const Benefits = () => {
  const [benefits, setBenefits] = useState([]);
  const [filteredBenefits, setFilteredBenefits] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBenefit, setSelectedBenefit] = useState(null);
  const [showApplicationForm, setShowApplicationForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const { notify } = useNotify();

  // Load benefits from API
  useEffect(() => {
    loadBenefits();
  }, []);

  const loadBenefits = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:3001/api'}/benefits`);
      if (response.ok) {
        const data = await response.json();
        setBenefits(data.data.benefits || []);
        setFilteredBenefits(data.data.benefits || []);
      }
      setLoading(false);
    } catch (error) {
      console.error('Error loading benefits:', error);
      setLoading(false);
    }
  };

  // All benefits loaded from real API

  // Filter benefits based on category and search term
  useEffect(() => {
    let filtered = benefits;

    // Category filter
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(benefit => benefit.category === selectedCategory);
    }

    // Search filter
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      filtered = filtered.filter(benefit =>
        benefit.title.toLowerCase().includes(searchLower) ||
        benefit.description.toLowerCase().includes(searchLower) ||
        benefit.category.toLowerCase().includes(searchLower)
      );
    }

    setFilteredBenefits(filtered);
  }, [benefits, selectedCategory, searchTerm]);

  const categories = [
    { id: 'all', name: 'All Benefits', icon: 'fas fa-th-large' },
    { id: 'health', name: 'Health & Wellness', icon: 'fas fa-heartbeat' },
    { id: 'education', name: 'Education & Development', icon: 'fas fa-graduation-cap' },
    { id: 'workplace', name: 'Workplace Flexibility', icon: 'fas fa-laptop-house' },
    { id: 'family', name: 'Family Support', icon: 'fas fa-home' },
    { id: 'financial', name: 'Financial Assistance', icon: 'fas fa-dollar-sign' }
  ];

  const handleApplyForBenefit = (benefit) => {
    setSelectedBenefit(benefit);
    setShowApplicationForm(true);
  };

  const handleFormSubmit = async (formData) => {
    setSubmitting(true);
    
    // Get auth token if available (move outside try block for proper scoping)
    const token = localStorage.getItem('token');
    
    try {
      const headers = {
        'Content-Type': 'application/json'
      };
      
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      // Submit application to real API with new contact info structure
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      const url = `${apiUrl}/benefits/${selectedBenefit._id}/apply`;
      const requestBody = {
        reason: formData.additionalComments || 'Application for benefit',
        contactInfo: {
          name: formData.applicantName,
          email: formData.applicantEmail,
          phone: formData.applicantPhone
        },
        additionalInfo: formData.additionalComments
      };

      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody)
      });
      
      let result;
      try {
        result = await response.json();
      } catch (jsonError) {
        console.error('Failed to parse response as JSON:', jsonError);
        throw new Error('Invalid response from server');
      }

      if (response.ok && result.success) {
        // Show success notification
        const benefitName = selectedBenefit.title || 'benefit';
        notify.benefits.applied(benefitName);
        notify.info('You will receive a confirmation email shortly.', 'Email Confirmation');
        
        // Notify HR/admins about new benefit application
        notify.push.admins(
          'New Benefit Application',
          `New application submitted for ${benefitName}`,
          { type: 'info', priority: 'normal', emailEnabled: true }
        ).catch(() => {
          // Silently handle push notification failures
        });
        
        setShowApplicationForm(false);
        setSelectedBenefit(null);
      } else {
        throw new Error(result.message || 'Failed to submit application');
      }
      
    } catch (error) {
      console.error('Error submitting application:', error);
      
      let errorMessage = 'Please check your information and try again.';
      
      if (error.message) {
        errorMessage = error.message;
      }
      
      // Check for specific error types
      if (error.message && error.message.includes('validation')) {
        notify.validation('Please fill in all required fields correctly.');
      } else if (error.message && error.message.includes('network')) {
        notify.error('Network error. Please check your connection and try again.', 'Connection Failed');
      } else if (error.message && error.message.includes('authentication')) {
        notify.error('Please log in again and try submitting your application.', 'Authentication Required');
      } else {
        notify.error(errorMessage, 'Application Failed');
      }
      
      // Additional specific checks
      if (!token) {
        notify.error('Please log in to submit your application.', 'Login Required');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="benefits-page">
        <Header />
        <Loading />
        <Footer />
      </div>
    );
  }

  return (
    <div className="benefits-page">
      <Header />
      
      <main className="benefits-main">
        {/* Page Header */}
        <section className="benefits-hero">
          <div className="container">
            <div className="hero-content">
              <h1 className="page-title">
                <i className="fas fa-gift"></i>
                Employee Benefits
              </h1>
              <p className="page-subtitle">
                Discover and apply for the comprehensive benefits package designed to support your well-being and career growth.
              </p>
            </div>
          </div>
        </section>

        {/* Filters and Search */}
        <section className="benefits-filters">
          <div className="container">
            <div className="filter-controls">
              <div className="search-section">
                <div className="search-box">
                  <i className="fas fa-search"></i>
                  <input
                    type="text"
                    placeholder="Search benefits..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="search-input"
                  />
                </div>
              </div>
              
              <div className="category-filters">
                {categories.map(category => (
                  <button
                    key={category.id}
                    className={`category-btn ${selectedCategory === category.id ? 'active' : ''}`}
                    onClick={() => setSelectedCategory(category.id)}
                  >
                    <i className={category.icon}></i>
                    <span>{category.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Benefits Grid */}
        <section className="benefits-content">
          <div className="container">
            <div className="benefits-header">
              <h2>Available Benefits</h2>
              <p className="results-count">
                Showing {filteredBenefits.length} of {benefits.length} benefit{benefits.length !== 1 ? 's' : ''}
              </p>
            </div>

            {filteredBenefits.length > 0 ? (
              <div className="benefits-grid">
                {filteredBenefits.map(benefit => (
                  <BenefitCard
                    key={benefit.id}
                    benefit={benefit}
                    onApply={() => handleApplyForBenefit(benefit)}
                  />
                ))}
              </div>
            ) : (
              <div className="no-benefits">
                <div className="no-benefits-icon">
                  <i className="fas fa-search"></i>
                </div>
                <h3>No Benefits Found</h3>
                <p>Try adjusting your search or filter criteria.</p>
                <button 
                  onClick={() => {
                    setSearchTerm('');
                    setSelectedCategory('all');
                  }}
                  className="btn btn-outline"
                >
                  Clear Filters
                </button>
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />

      {/* Application Form Modal */}
      {showApplicationForm && selectedBenefit && (
        <Modal
          isOpen={showApplicationForm}
          onClose={() => {
            if (!submitting) {
              setShowApplicationForm(false);
              setSelectedBenefit(null);
            }
          }}
          title={`Apply for ${selectedBenefit.title}`}
        >
          <BenefitForm
            benefit={selectedBenefit}
            onSubmit={handleFormSubmit}
            onCancel={() => {
              setShowApplicationForm(false);
              setSelectedBenefit(null);
            }}
            isSubmitting={submitting}
          />
        </Modal>
      )}
    </div>
  );
};

export default Benefits;
