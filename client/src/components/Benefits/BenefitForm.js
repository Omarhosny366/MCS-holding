import React, { useState } from 'react';
import './BenefitForm.css';

const BenefitForm = ({ benefit, onSubmit, onCancel, isSubmitting }) => {
  const [formData, setFormData] = useState({
    applicantName: '',
    applicantEmail: '',
    applicantPhone: '',
    additionalComments: '',
    agreeToTerms: false
  });

  const [errors, setErrors] = useState({});

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));

    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.applicantName.trim()) {
      newErrors.applicantName = 'Full name is required';
    }

    if (!formData.applicantEmail.trim()) {
      newErrors.applicantEmail = 'Email address is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.applicantEmail)) {
      newErrors.applicantEmail = 'Please enter a valid email address';
    }

    if (!formData.applicantPhone.trim()) {
      newErrors.applicantPhone = 'Phone number is required';
    } else if (!/^[+]?[1-9][\d]{0,15}$/.test(formData.applicantPhone.replace(/[\s\-()]/g, ''))) {
      newErrors.applicantPhone = 'Please enter a valid phone number';
    }

    if (!formData.agreeToTerms) {
      newErrors.agreeToTerms = 'You must agree to the terms and conditions';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (validateForm()) {
      onSubmit(formData);
    }
  };

  return (
    <div className="benefit-form">
      <div className="form-header">
        <div className="benefit-info">
          <div className="benefit-icon-small">
            <i className={benefit.icon}></i>
          </div>
          <div>
            <h3>{benefit.title}</h3>
            <p>Please fill out the form below to apply for this benefit.</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="application-form">
        {/* Personal Information */}
        <div className="form-section">
          <h4>Contact Information</h4>
          <p className="form-section-description">
            <i className="fas fa-info-circle"></i>
            We'll use this information to contact you about your application and send a follow-up survey in one week.
          </p>
          
          <div className="form-group">
            <label htmlFor="applicantName" className="form-label required">
              <i className="fas fa-user"></i>
              Full Name
            </label>
            <input
              type="text"
              id="applicantName"
              name="applicantName"
              value={formData.applicantName}
              onChange={handleInputChange}
              className={`form-control ${errors.applicantName ? 'error' : ''}`}
              placeholder="Enter your full name"
              disabled={isSubmitting}
            />
            {errors.applicantName && (
              <div className="error-message">
                <i className="fas fa-exclamation-circle"></i>
                {errors.applicantName}
              </div>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="applicantEmail" className="form-label required">
              <i className="fas fa-envelope"></i>
              Email Address
            </label>
            <input
              type="email"
              id="applicantEmail"
              name="applicantEmail"
              value={formData.applicantEmail}
              onChange={handleInputChange}
              className={`form-control ${errors.applicantEmail ? 'error' : ''}`}
              placeholder="Enter your email address"
              disabled={isSubmitting}
            />
            {errors.applicantEmail && (
              <div className="error-message">
                <i className="fas fa-exclamation-circle"></i>
                {errors.applicantEmail}
              </div>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="applicantPhone" className="form-label required">
              <i className="fas fa-phone"></i>
              Phone Number
            </label>
            <input
              type="tel"
              id="applicantPhone"
              name="applicantPhone"
              value={formData.applicantPhone}
              onChange={handleInputChange}
              className={`form-control ${errors.applicantPhone ? 'error' : ''}`}
              placeholder="Enter your phone number"
              disabled={isSubmitting}
            />
            {errors.applicantPhone && (
              <div className="error-message">
                <i className="fas fa-exclamation-circle"></i>
                {errors.applicantPhone}
              </div>
            )}
          </div>
        </div>

        {/* Benefit Requirements Review */}
        <div className="form-section">
          <h4>Requirements Checklist</h4>
          <div className="requirements-review">
            <p className="requirements-note">
              Please ensure you meet the following requirements:
            </p>
            <ul className="requirements-checklist">
              {benefit.requirements.map((requirement, index) => (
                <li key={index}>
                  <i className="fas fa-check-circle"></i>
                  {requirement}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Additional Comments */}
        <div className="form-section">
          <div className="form-group">
            <label htmlFor="additionalComments" className="form-label">
              <i className="fas fa-comment"></i>
              Additional Comments (Optional)
            </label>
            <textarea
              id="additionalComments"
              name="additionalComments"
              value={formData.additionalComments}
              onChange={handleInputChange}
              className="form-control form-textarea"
              placeholder="Any additional information you'd like to provide..."
              rows="4"
              disabled={isSubmitting}
            />
          </div>
        </div>

        {/* Terms and Conditions */}
        <div className="form-section">
          <div className="form-group checkbox-group">
            <label className="checkbox-label">
              <input
                type="checkbox"
                name="agreeToTerms"
                checked={formData.agreeToTerms}
                onChange={handleInputChange}
                className={`form-checkbox ${errors.agreeToTerms ? 'error' : ''}`}
                disabled={isSubmitting}
              />
              <span className="checkmark"></span>
              <span className="checkbox-text">
                I agree to the terms and conditions and understand that this application will be reviewed by the HR department. 
                I certify that all information provided is accurate and complete.
              </span>
            </label>
            {errors.agreeToTerms && (
              <div className="error-message">
                <i className="fas fa-exclamation-circle"></i>
                {errors.agreeToTerms}
              </div>
            )}
          </div>
        </div>

        {/* Form Actions */}
        <div className="form-actions">
          <button
            type="button"
            onClick={onCancel}
            className="btn btn-outline cancel-btn"
            disabled={isSubmitting}
          >
            <i className="fas fa-times"></i>
            Cancel
          </button>
          
          <button
            type="submit"
            className="btn btn-primary submit-btn"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <div className="loading-spinner"></div>
                Submitting...
              </>
            ) : (
              <>
                <i className="fas fa-paper-plane"></i>
                Submit Application
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default BenefitForm;
