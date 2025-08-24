import React, { memo, useState, useEffect, useRef } from 'react';

// Performance wrapper component that implements lazy loading and optimization strategies
const PerformanceWrapper = memo(({ 
  children, 
  enableLazyLoad = false,
  threshold = 0.1,
  fallback = null,
  errorBoundary = false
}) => {
  const [isVisible, setIsVisible] = useState(!enableLazyLoad);
  const [hasError, setHasError] = useState(false);
  const ref = useRef();

  useEffect(() => {
    if (!enableLazyLoad || isVisible) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(ref.current);
        }
      },
      { threshold }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => {
      if (ref.current) {
        observer.unobserve(ref.current);
      }
    };
  }, [enableLazyLoad, threshold, isVisible]);

  if (hasError && errorBoundary) {
    return (
      <div className="error-fallback">
        <p>Something went wrong loading this content.</p>
      </div>
    );
  }

  if (!isVisible) {
    return (
      <div ref={ref} className="lazy-placeholder">
        {fallback || <div className="loading-skeleton"></div>}
      </div>
    );
  }

  try {
    return (
      <div ref={ref}>
        {children}
      </div>
    );
  } catch (error) {
    if (errorBoundary) {
      setHasError(true);
      return null;
    }
    throw error;
  }
});

PerformanceWrapper.displayName = 'PerformanceWrapper';

// Higher-order component for memoizing components with custom comparison
export const withPerformanceOptimization = (Component, customCompare = null) => {
  const MemoizedComponent = memo(Component, customCompare);
  MemoizedComponent.displayName = `WithPerformance(${Component.displayName || Component.name})`;
  return MemoizedComponent;
};

// Hook for debounced state updates
export const useDebounce = (value, delay) => {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
};

// Hook for throttled callbacks
export const useThrottle = (callback, delay) => {
  const callbackRef = useRef(callback);
  const lastRun = useRef(Date.now());

  useEffect(() => {
    callbackRef.current = callback;
  });

  return (...args) => {
    if (Date.now() - lastRun.current >= delay) {
      callbackRef.current(...args);
      lastRun.current = Date.now();
    }
  };
};

// Image optimization component
export const OptimizedImage = memo(({ 
  src, 
  alt, 
  className = '', 
  lazy = true,
  placeholder = null,
  ...props 
}) => {
  const [imageSrc, setImageSrc] = useState(lazy ? null : src); // Fix: Load immediately if not lazy
  const [imageRef, setImageRef] = useState();
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let observer;
    
    if (lazy && imageRef && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        entries => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              setImageSrc(src);
              observer.unobserve(imageRef);
            }
          });
        },
        { threshold: 0.1 }
      );
      observer.observe(imageRef);
    } else if (!lazy) {
      setImageSrc(src); // Ensure src is set for non-lazy images
    }

    return () => {
      if (observer && imageRef) {
        observer.unobserve(imageRef);
      }
    };
  }, [imageRef, src, lazy]);

  const handleLoad = () => {
    setIsLoaded(true);
  };

  const handleError = () => {
    setHasError(true);
    setIsLoaded(false);
  };

  if (hasError) {
    return (
      <div className={`image-error ${className}`} {...props}>
        <div className="error-placeholder">
          <i className="fas fa-image"></i>
          <span>Image failed to load</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`optimized-image-container ${className}`} ref={setImageRef}>
      {imageSrc && (
        <img
          src={imageSrc}
          alt={alt}
          onLoad={handleLoad}
          onError={handleError}
          className={`optimized-image ${isLoaded ? 'loaded' : 'loading'}`}
          {...props}
        />
      )}
      {!isLoaded && !hasError && (
        <div className="image-skeleton">
          <div className="skeleton-shimmer"></div>
        </div>
      )}
    </div>
  );
});

OptimizedImage.displayName = 'OptimizedImage';

export default PerformanceWrapper;
