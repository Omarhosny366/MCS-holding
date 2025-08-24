import React from 'react';
import './BenefitCard.css';

const BenefitCard = ({ benefit, onApply }) => {
  const formatDeadline = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = date - now;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) {
      return { text: 'Application Closed', isExpired: true };
    } else if (diffDays === 0) {
      return { text: 'Last Day to Apply', isUrgent: true };
    } else if (diffDays <= 7) {
      return { text: `${diffDays} day${diffDays > 1 ? 's' : ''} left`, isUrgent: true };
    } else {
      return { 
        text: date.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric'
        }), 
        isNormal: true 
      };
    }
  };

  const getCategoryColor = (category) => {
    const colors = {
      health: 'category-health',
      education: 'category-education',
      workplace: 'category-workplace',
      family: 'category-family',
      financial: 'category-financial'
    };
    return colors[category] || 'category-default';
  };

  const deadline = formatDeadline(benefit.applicationDeadline);

  return (
    <div className={`benefit-card ${getCategoryColor(benefit.category)}`}>
      <div className="benefit-card-header">
        <div className="benefit-icon">
          <i className={benefit.icon}></i>
        </div>
        <div className="benefit-title-section">
          <h3 className="benefit-title">{benefit.title}</h3>
          <div className={`deadline-badge ${deadline.isExpired ? 'expired' : deadline.isUrgent ? 'urgent' : 'normal'}`}>
            <i className="fas fa-calendar"></i>
            <span>{deadline.text}</span>
          </div>
        </div>
      </div>

      <div className="benefit-description">
        <p>{benefit.description}</p>
      </div>

      <div className="benefit-details">
        <div className="benefit-section">
          <h4>
            <i className="fas fa-check-circle"></i>
            What You Get
          </h4>
          <ul className="benefit-list">
            {(benefit.benefits || []).map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="benefit-section">
          <h4>
            <i className="fas fa-clipboard-list"></i>
            Requirements
          </h4>
          <ul className="requirements-list">
            {(benefit.requirements || []).map((requirement, index) => (
              <li key={index}>{requirement}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="benefit-card-footer">
        <button 
          className={`apply-btn ${deadline.isExpired ? 'disabled' : ''}`}
          onClick={() => onApply(benefit)}
          disabled={deadline.isExpired}
        >
          {deadline.isExpired ? (
            <>
              <i className="fas fa-times-circle"></i>
              Application Closed
            </>
          ) : (
            <>
              <i className="fas fa-paper-plane"></i>
              Apply Now
            </>
          )}
        </button>
      </div>

      {/* Card decoration */}
      <div className="card-decoration">
        <div className="decoration-circle circle-1"></div>
        <div className="decoration-circle circle-2"></div>
      </div>
    </div>
  );
};

export default BenefitCard;
