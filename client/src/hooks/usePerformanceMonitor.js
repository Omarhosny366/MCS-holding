import { useEffect, useRef } from 'react';

// Hook for monitoring component performance and rendering
export const usePerformanceMonitor = (componentName, enabled = process.env.NODE_ENV === 'development') => {
  const renderCount = useRef(0);
  const startTime = useRef(null);

  useEffect(() => {
    if (!enabled) return;

    renderCount.current += 1;
    startTime.current = performance.now();

    return () => {
      if (startTime.current) {
        const renderTime = performance.now() - startTime.current;
        if (renderTime > 16) { // Log only slow renders (>16ms)
          console.log(`🐌 Slow render detected in ${componentName}: ${renderTime.toFixed(2)}ms (render #${renderCount.current})`);
        }
      }
    };
  });

  useEffect(() => {
    if (!enabled) return;
    console.log(`📊 ${componentName} rendered ${renderCount.current} times`);
  });
};

// Hook for monitoring API call performance
export const useApiPerformance = () => {
  const trackApiCall = (url, startTime, endTime, success) => {
    const duration = endTime - startTime;
    const method = success ? '✅' : '❌';
    
    if (duration > 1000) {
      console.warn(`${method} Slow API call: ${url} took ${duration.toFixed(2)}ms`);
    } else if (process.env.NODE_ENV === 'development') {
      console.log(`${method} API call: ${url} took ${duration.toFixed(2)}ms`);
    }
    
    // Track performance metrics
    if (window.performance && window.performance.mark) {
      const markName = `api-${url.replace(/[^a-zA-Z0-9]/g, '-')}-${Date.now()}`;
      window.performance.mark(markName);
    }
  };

  return { trackApiCall };
};

// Hook for memory usage monitoring
export const useMemoryMonitor = (interval = 10000) => {
  useEffect(() => {
    if (!window.performance || !window.performance.memory) return;

    const checkMemory = () => {
      const memory = window.performance.memory;
      const used = Math.round(memory.usedJSHeapSize / 1048576 * 100) / 100;
      const total = Math.round(memory.totalJSHeapSize / 1048576 * 100) / 100;
      
      if (used > 50) { // Alert if using more than 50MB
        console.warn(`⚠️ High memory usage: ${used}MB / ${total}MB`);
      }
    };

    const intervalId = setInterval(checkMemory, interval);
    return () => clearInterval(intervalId);
  }, [interval]);
};

export default usePerformanceMonitor;
