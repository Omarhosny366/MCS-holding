import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import Header from '../components/Layout/Header';
import Footer from '../components/Layout/Footer';
import Loading from '../components/Common/Loading';
import './BenefitFeedback.css';

const BenefitFeedback = () => {
  const { token } = useParams();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackData, setFeedbackData] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState(null);

  const [formData, setFormData] = useState({
    actuallyApplied: null,
    rating: 0,
    comments: '',
    processSatisfaction: 0,
    wouldRecommend: null,
    applicationDifficulty: ''
  });

  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    loadFeedbackForm();
  }, [token]);

  const loadFeedbackForm = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/feedback/${token}`);
      const result = await response.json();

      if (response.ok && result.success) {
        setFeedbackData(result.data);
      } else {
        setError(result.message || 'Feedback form not found or expired');
      }
    } catch (err) {
      console.error('Error loading feedback form:', err);
      setError('Unable to load feedback form. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type } = e.target;
    let processedValue = value;

    if (type === 'radio') {
      if (name === 'actuallyApplied' || name === 'wouldRecommend') {
        processedValue = value === 'true';
      }
    }

    if (name === 'rating' || name === 'processSatisfaction') {
      processedValue = parseInt(value);
    }

    setFormData(prev => ({
      ...prev,
      [name]: processedValue
    }));

    // Clear error when user starts inputting
    if (formErrors[name]) {
      setFormErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateForm = () => {
    const errors = {};

    if (formData.actuallyApplied === null) {
      errors.actuallyApplied = 'Please let us know if you applied for the benefit';
    }

    if (!formData.rating || formData.rating < 1) {
      errors.rating = 'Please provide a rating for the benefit';
    }

    if (formData.processSatisfaction && formData.processSatisfaction < 1) {
      errors.processSatisfaction = 'Please provide a valid satisfaction rating';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(`/api/feedback/${token}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });

      const result = await response.json();

      if (response.ok && result.success) {
        setSubmitted(true);
      } else {
        setError(result.message || 'Failed to submit feedback');
      }
    } catch (err) {
      console.error('Error submitting feedback:', err);
      setError('Unable to submit feedback. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderStarRating = (name, value, label, required = false) => (
    <div className="form-group">
      <label className={`form-label ${required ? 'required' : ''}`}>
        {label}
      </label>
      <div className="star-rating">
        {[1, 2, 3, 4, 5].map((star) => (
          <label key={star} className="star-label">
            <input
              type="radio"
              name={name}
              value={star}
              checked={value === star}
              onChange={handleInputChange}
              disabled={submitting}
            />
            <i className={`fas fa-star ${value >= star ? 'active' : ''}`}></i>
          </label>
        ))}
        <span className="star-label-text">
          {value === 1 && 'Poor'}
          {value === 2 && 'Fair'}
          {value === 3 && 'Good'}
          {value === 4 && 'Very Good'}
          {value === 5 && 'Excellent'}
          {value === 0 && 'Select rating'}
        </span>
      </div>
      {formErrors[name] && (
        <div className="error-message">
          <i className="fas fa-exclamation-circle"></i>
          {formErrors[name]}
        </div>
      )}
    </div>
  );

  if (loading) {
    return (
      <div className="feedback-page">
        <Header />
        <Loading />
        <Footer />
      </div>
    );
  }

  if (error) {
    return (
      <div className="feedback-page">
        <Header />
        <div className="container">
          <div className="feedback-container">
            <div className="error-state">
              <div className="error-icon">
                <i className="fas fa-exclamation-triangle"></i>
              </div>
              <h2>Feedback Not Available</h2>
              <p>{error}</p>
              <div className="error-help">
                <p>If you believe this is an error, please contact support:</p>
                <a href="mailto:support@mcsholding.com">support@mcsholding.com</a>
              </div>
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="feedback-page">
        <Header />
        <div className="container">
          <div className="feedback-container">
            <div className="success-state">
              <div className="success-icon">
                <i className="fas fa-check-circle"></i>
              </div>
              <h2>Thank You for Your Feedback!</h2>
              <p>Your responses have been submitted successfully.</p>
              <div className="success-details">
                <p>Your feedback helps us improve our benefits program for everyone.</p>
                <p>We appreciate you taking the time to share your experience with us.</p>
              </div>
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="feedback-page">
      <Header />
      <div className="container">
        <div className="feedback-container">
          <div className="feedback-header">
            <div className="benefit-info">
              <div className="benefit-icon">
                <i className="fas fa-clipboard-list"></i>
              </div>
              <div className="benefit-details">
                <h1>Benefit Feedback</h1>
                <h2>{feedbackData?.benefit?.title}</h2>
                <p className="application-number">
                  Application #{feedbackData?.application?.applicationNumber}
                </p>
                {feedbackData?.daysRemaining && (
                  <p className="expiry-notice">
                    <i className="fas fa-clock"></i>
                    This feedback form expires in {feedbackData.daysRemaining} days
                  </p>
                )}
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="feedback-form">
            {/* Application Status */}
            <div className="form-section">
              <h3>Application Status</h3>
              <div className="form-group">
                <label className="form-label required">
                  Did you actually apply for or subscribe to this benefit?
                </label>
                <div className="radio-group">
                  <label className="radio-label">
                    <input
                      type="radio"
                      name="actuallyApplied"
                      value="true"
                      checked={formData.actuallyApplied === true}
                      onChange={handleInputChange}
                      disabled={submitting}
                    />
                    <span className="radio-button"></span>
                    Yes, I applied/subscribed
                  </label>
                  <label className="radio-label">
                    <input
                      type="radio"
                      name="actuallyApplied"
                      value="false"
                      checked={formData.actuallyApplied === false}
                      onChange={handleInputChange}
                      disabled={submitting}
                    />
                    <span className="radio-button"></span>
                    No, I did not apply/subscribe
                  </label>
                </div>
                {formErrors.actuallyApplied && (
                  <div className="error-message">
                    <i className="fas fa-exclamation-circle"></i>
                    {formErrors.actuallyApplied}
                  </div>
                )}
              </div>
            </div>

            {/* Benefit Rating */}
            <div className="form-section">
              <h3>Benefit Evaluation</h3>
              {renderStarRating('rating', formData.rating, 'How would you rate this benefit overall?', true)}
              
              {renderStarRating('processSatisfaction', formData.processSatisfaction, 'How satisfied were you with the application process?')}

              <div className="form-group">
                <label className="form-label">
                  How difficult was the application process?
                </label>
                <select
                  name="applicationDifficulty"
                  value={formData.applicationDifficulty}
                  onChange={handleInputChange}
                  className="form-control"
                  disabled={submitting}
                >
                  <option value="">Select difficulty level</option>
                  <option value="very_easy">Very Easy</option>
                  <option value="easy">Easy</option>
                  <option value="moderate">Moderate</option>
                  <option value="difficult">Difficult</option>
                  <option value="very_difficult">Very Difficult</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">
                  Would you recommend this benefit to your colleagues?
                </label>
                <div className="radio-group">
                  <label className="radio-label">
                    <input
                      type="radio"
                      name="wouldRecommend"
                      value="true"
                      checked={formData.wouldRecommend === true}
                      onChange={handleInputChange}
                      disabled={submitting}
                    />
                    <span className="radio-button"></span>
                    Yes, I would recommend it
                  </label>
                  <label className="radio-label">
                    <input
                      type="radio"
                      name="wouldRecommend"
                      value="false"
                      checked={formData.wouldRecommend === false}
                      onChange={handleInputChange}
                      disabled={submitting}
                    />
                    <span className="radio-button"></span>
                    No, I would not recommend it
                  </label>
                </div>
              </div>
            </div>

            {/* Additional Comments */}
            <div className="form-section">
              <h3>Additional Feedback</h3>
              <div className="form-group">
                <label className="form-label">
                  Any additional comments or suggestions?
                </label>
                <textarea
                  name="comments"
                  value={formData.comments}
                  onChange={handleInputChange}
                  className="form-control form-textarea"
                  placeholder="Share your thoughts, suggestions, or any issues you encountered..."
                  rows="4"
                  disabled={submitting}
                />
              </div>
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="submit-btn"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <div className="loading-spinner"></div>
                    Submitting...
                  </>
                ) : (
                  <>
                    <i className="fas fa-paper-plane"></i>
                    Submit Feedback
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default BenefitFeedback;
