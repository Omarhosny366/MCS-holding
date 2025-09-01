import React, { useState, useEffect, useCallback } from 'react';
import { OptimizedImage } from '../Common/PerformanceWrapper';
import './PhotoSlideshow.css';

const PhotoSlideshow = ({ 
  photos = [], 
  autoplay = true, 
  interval = 5000,
  showDots = true,
  showArrows = true,
  height = '300px',
  aspectRatio = 'landscape'
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(autoplay);
  const [isLoading, setIsLoading] = useState(true);

  // Next slide function
  const nextSlide = useCallback(() => {
    if (photos.length === 0) return;
    setCurrentIndex((prevIndex) => 
      prevIndex === photos.length - 1 ? 0 : prevIndex + 1
    );
  }, [photos.length]);

  // Previous slide function
  const prevSlide = useCallback(() => {
    if (photos.length === 0) return;
    setCurrentIndex((prevIndex) => 
      prevIndex === 0 ? photos.length - 1 : prevIndex - 1
    );
  }, [photos.length]);

  // Go to specific slide
  const goToSlide = (index) => {
    setCurrentIndex(index);
  };

  // Toggle autoplay
  const toggleAutoplay = useCallback(() => {
    setIsPlaying(!isPlaying);
  }, [isPlaying]);

  // Auto-advance slides
  useEffect(() => {
    if (!isPlaying || photos.length <= 1) return;

    const timer = setInterval(nextSlide, interval);
    return () => clearInterval(timer);
  }, [isPlaying, interval, nextSlide, photos.length]);

  // Handle initial loading
  useEffect(() => {
    if (photos.length > 0) {
      setIsLoading(false);
    }
  }, [photos]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyPress = (event) => {
      if (event.key === 'ArrowLeft') {
        prevSlide();
      } else if (event.key === 'ArrowRight') {
        nextSlide();
      } else if (event.key === ' ') {
        event.preventDefault();
        toggleAutoplay();
      }
    };

    document.addEventListener('keydown', handleKeyPress);
    return () => document.removeEventListener('keydown', handleKeyPress);
  }, [nextSlide, prevSlide, toggleAutoplay]);

  // Show loading state
  if (isLoading || photos.length === 0) {
    return (
      <div className="slideshow-container" style={{ height }} data-aspect-ratio={aspectRatio}>
        <div className="slideshow-placeholder">
          <div className="placeholder-icon">
            <i className="fas fa-image"></i>
          </div>
          <p className="placeholder-text">
            {photos.length === 0 ? 'No photos available' : 'Loading photos...'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="slideshow-container" style={{ height }} data-aspect-ratio={aspectRatio}>
      {/* Main slideshow */}
      <div className="slideshow-wrapper">
        <div 
          className="slideshow-track"
          style={{ transform: `translateX(-${currentIndex * 100}%)` }}
        >
          {photos.map((photo, index) => (
            <div key={photo.id || index} className="slide">
              <img
                src={photo.src}
                alt={photo.alt || `Slide ${index + 1}`}
                className="slide-image"
                loading={index > 0 ? "lazy" : "eager"}
                onError={(e) => {
                  // Try alternative URLs if the primary fails
                  const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
                  if (!e.target.dataset.retryCount) {
                    e.target.dataset.retryCount = '1';
                    // Try the /photos/:id/image endpoint
                    e.target.src = `${apiUrl}/photos/${photo.id}/image`;
                  } else if (e.target.dataset.retryCount === '1') {
                    e.target.dataset.retryCount = '2';
                    // Try S3 direct endpoint
                    e.target.src = `${apiUrl}/s3-images/${photo.id}`;
                  } else {
                    // Show fallback image or hide image
                    e.target.style.display = 'none';
                  }
                }}
              />
              {photo.caption && (
                <div className="slide-caption">
                  <p>{photo.caption}</p>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Navigation arrows */}
        {showArrows && photos.length > 1 && (
          <>
            <button 
              className="slideshow-arrow arrow-prev"
              onClick={prevSlide}
              aria-label="Previous slide"
            >
              <i className="fas fa-chevron-left"></i>
            </button>
            <button 
              className="slideshow-arrow arrow-next"
              onClick={nextSlide}
              aria-label="Next slide"
            >
              <i className="fas fa-chevron-right"></i>
            </button>
          </>
        )}

        {/* Play/Pause button */}
        {photos.length > 1 && (
          <button 
            className="slideshow-play-pause"
            onClick={toggleAutoplay}
            aria-label={isPlaying ? 'Pause slideshow' : 'Play slideshow'}
          >
            <i className={`fas ${isPlaying ? 'fa-pause' : 'fa-play'}`}></i>
          </button>
        )}
      </div>

      {/* Dots navigation */}
      {showDots && photos.length > 1 && (
        <div className="slideshow-dots">
          {photos.map((_, index) => (
            <button
              key={index}
              className={`dot ${index === currentIndex ? 'active' : ''}`}
              onClick={() => goToSlide(index)}
              aria-label={`Go to slide ${index + 1}`}
            />
          ))}
        </div>
      )}

      {/* Slide counter */}
      {photos.length > 1 && (
        <div className="slideshow-counter">
          <span>{currentIndex + 1} / {photos.length}</span>
        </div>
      )}
    </div>
  );
};

export default PhotoSlideshow;
