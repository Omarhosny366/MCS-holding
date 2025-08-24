// API timeout utilities to prevent hanging requests due to MongoDB connection issues

/**
 * Fetch with timeout to prevent hanging on slow database connections
 * @param {string} url - API endpoint URL
 * @param {object} options - Fetch options
 * @param {number} timeout - Timeout in milliseconds (default: 5000)
 */
export const fetchWithTimeout = async (url, options = {}, timeout = 5000) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    
    if (error.name === 'AbortError') {
      throw new Error(`Request timed out after ${timeout}ms`);
    }
    throw error;
  }
};

/**
 * Promise race with timeout
 * @param {Promise} promise - Promise to race
 * @param {number} timeout - Timeout in milliseconds
 * @param {string} errorMessage - Custom error message
 */
export const promiseWithTimeout = (promise, timeout = 5000, errorMessage = 'Request timed out') => {
  return Promise.race([
    promise,
    new Promise((_, reject) => 
      setTimeout(() => reject(new Error(errorMessage)), timeout)
    )
  ]);
};

/**
 * Fetch multiple URLs with individual timeouts
 * @param {Array} requests - Array of {url, options, timeout} objects
 */
export const fetchMultipleWithTimeout = async (requests) => {
  const promises = requests.map(({ url, options = {}, timeout = 5000, key }) => 
    fetchWithTimeout(url, options, timeout).then(response => ({
      key,
      success: true,
      response
    })).catch(error => ({
      key,
      success: false,
      error: error.message
    }))
  );

  return Promise.allSettled(promises);
};

/**
 * Check if MongoDB/database is having connection issues based on error patterns
 * @param {Error} error - The error to check
 */
export const isDatabaseConnectionError = (error) => {
  const errorMessage = error.message.toLowerCase();
  const connectionErrors = [
    'mongodb disconnected',
    'connection pool',
    'econnreset',
    'pool cleared',
    'network error',
    'timeout',
    'connection refused'
  ];
  
  return connectionErrors.some(pattern => errorMessage.includes(pattern));
};

/**
 * Exponential backoff retry for database-related failures
 * @param {Function} apiCall - Function that returns a Promise
 * @param {number} maxRetries - Maximum number of retries
 * @param {number} baseDelay - Base delay in milliseconds
 */
export const retryWithBackoff = async (apiCall, maxRetries = 2, baseDelay = 1000) => {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await apiCall();
    } catch (error) {
      const isLastAttempt = attempt === maxRetries;
      const isDbError = isDatabaseConnectionError(error);
      
      if (isLastAttempt || !isDbError) {
        throw error;
      }
      
      // Exponential backoff: 1s, 2s, 4s, etc.
      const delay = baseDelay * Math.pow(2, attempt);
      console.warn(`API call failed (attempt ${attempt + 1}/${maxRetries + 1}), retrying in ${delay}ms:`, error.message);
      
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
};

/**
 * Circuit breaker pattern - stop making requests if too many failures
 */
class CircuitBreaker {
  constructor(threshold = 3, resetTimeout = 60000) {
    this.failureCount = 0;
    this.threshold = threshold;
    this.resetTimeout = resetTimeout;
    this.state = 'CLOSED'; // CLOSED, OPEN, HALF_OPEN
    this.nextRetry = null;
  }

  async execute(apiCall) {
    if (this.state === 'OPEN') {
      if (Date.now() >= this.nextRetry) {
        this.state = 'HALF_OPEN';
      } else {
        throw new Error('Circuit breaker is OPEN - too many failures');
      }
    }

    try {
      const result = await apiCall();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  onSuccess() {
    this.failureCount = 0;
    this.state = 'CLOSED';
    this.nextRetry = null;
  }

  onFailure() {
    this.failureCount++;
    if (this.failureCount >= this.threshold) {
      this.state = 'OPEN';
      this.nextRetry = Date.now() + this.resetTimeout;
      console.warn(`Circuit breaker OPEN - ${this.failureCount} failures detected. Will retry after ${this.resetTimeout}ms`);
    }
  }
}

// Global circuit breaker for database operations
export const dbCircuitBreaker = new CircuitBreaker(3, 60000);

export default {
  fetchWithTimeout,
  promiseWithTimeout,
  fetchMultipleWithTimeout,
  isDatabaseConnectionError,
  retryWithBackoff,
  dbCircuitBreaker
};
