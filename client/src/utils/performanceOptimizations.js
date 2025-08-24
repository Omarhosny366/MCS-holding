// Performance optimization utilities for MCS Holdings Portal

/**
 * Debounce function to limit API calls during rapid user interactions
 */
export const debounce = (func, wait) => {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};

/**
 * Simple cache implementation for API responses
 */
class SimpleCache {
  constructor(ttl = 5 * 60 * 1000) { // 5 minutes default TTL
    this.cache = new Map();
    this.ttl = ttl;
  }

  set(key, value) {
    const item = {
      value,
      timestamp: Date.now()
    };
    this.cache.set(key, item);
  }

  get(key) {
    const item = this.cache.get(key);
    if (!item) return null;
    
    if (Date.now() - item.timestamp > this.ttl) {
      this.cache.delete(key);
      return null;
    }
    
    return item.value;
  }

  clear() {
    this.cache.clear();
  }

  has(key) {
    const item = this.cache.get(key);
    if (!item) return false;
    
    if (Date.now() - item.timestamp > this.ttl) {
      this.cache.delete(key);
      return false;
    }
    
    return true;
  }
}

// Global cache instances
export const apiCache = new SimpleCache(5 * 60 * 1000); // 5 minutes for API responses
export const imageCache = new SimpleCache(30 * 60 * 1000); // 30 minutes for image URLs

/**
 * Throttle function to limit function execution rate
 */
export const throttle = (func, limit) => {
  let inThrottle;
  return function() {
    const args = arguments;
    const context = this;
    if (!inThrottle) {
      func.apply(context, args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
};

/**
 * Lazy load images with intersection observer
 */
export const lazyLoadImages = () => {
  if ('IntersectionObserver' in window) {
    const imageObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const img = entry.target;
          img.src = img.dataset.src;
          img.classList.remove('lazy');
          imageObserver.unobserve(img);
        }
      });
    });

    const images = document.querySelectorAll('img[data-src]');
    images.forEach(img => imageObserver.observe(img));
  }
};

/**
 * Preload critical resources
 */
export const preloadCriticalResources = () => {
  // Preload critical fonts
  const fontLink = document.createElement('link');
  fontLink.rel = 'preload';
  fontLink.href = 'https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400;1,500&display=swap';
  fontLink.as = 'style';
  document.head.appendChild(fontLink);
};

/**
 * Optimize API requests with caching and error handling
 */
export const fetchWithCache = async (url, options = {}) => {
  const cacheKey = `${url}_${JSON.stringify(options)}`;
  
  // Check cache first
  if (apiCache.has(cacheKey)) {
    return apiCache.get(cacheKey);
  }
  
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Cache-Control': 'public, max-age=300', // 5 minutes browser cache
        ...options.headers
      }
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    
    // Cache successful responses
    apiCache.set(cacheKey, data);
    
    return data;
  } catch (error) {
    console.error(`API request failed for ${url}:`, error);
    throw error;
  }
};

/**
 * Bundle multiple API requests efficiently
 */
export const batchRequests = async (requests) => {
  const results = await Promise.allSettled(requests.map(request => 
    fetchWithCache(request.url, request.options)
  ));
  
  return results.map((result, index) => ({
    key: requests[index].key,
    success: result.status === 'fulfilled',
    data: result.status === 'fulfilled' ? result.value : null,
    error: result.status === 'rejected' ? result.reason : null
  }));
};

/**
 * Image optimization utilities
 */
export const optimizeImage = (src, options = {}) => {
  const { width, height, quality = 85, format = 'webp' } = options;
  
  // If it's an S3 URL, we can add query parameters for optimization
  if (src && src.includes('s3.amazonaws.com')) {
    const url = new URL(src);
    if (width) url.searchParams.set('w', width);
    if (height) url.searchParams.set('h', height);
    url.searchParams.set('q', quality);
    url.searchParams.set('fm', format);
    return url.toString();
  }
  
  return src;
};

/**
 * Memory usage monitoring and cleanup
 */
export const performCleanup = () => {
  // Clear old cache entries
  apiCache.clear();
  imageCache.clear();
  
  // Force garbage collection if available (development only)
  if (process.env.NODE_ENV === 'development' && window.gc) {
    window.gc();
  }
};

// Auto-cleanup every 30 minutes
if (typeof window !== 'undefined') {
  setInterval(performCleanup, 30 * 60 * 1000);
}

export default {
  debounce,
  throttle,
  apiCache,
  imageCache,
  lazyLoadImages,
  preloadCriticalResources,
  fetchWithCache,
  batchRequests,
  optimizeImage,
  performCleanup
};
