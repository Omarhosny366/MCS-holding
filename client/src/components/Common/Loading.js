import React from 'react';
import './Loading.css';

const Loading = ({ 
  size = 'medium', 
  overlay = false, 
  text = 'Loading...', 
  color = 'primary' 
}) => {
  const LoadingSpinner = () => (
    <div className={`loading-spinner spinner-${size} spinner-${color}`}>
      <div className="spinner-ring">
        <div></div>
        <div></div>
        <div></div>
        <div></div>
      </div>
    </div>
  );

  const LoadingContent = () => (
    <div className="loading-content">
      <LoadingSpinner />
      {text && <p className="loading-text">{text}</p>}
    </div>
  );

  if (overlay) {
    return (
      <div className="loading-overlay">
        <div className="loading-backdrop">
          <LoadingContent />
        </div>
      </div>
    );
  }

  return (
    <div className="loading-container">
      <LoadingContent />
    </div>
  );
};

export default Loading;
