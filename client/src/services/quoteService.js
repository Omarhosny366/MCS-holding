import { fetchWithTimeout } from '../utils/apiTimeout';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';

const quoteService = {
  // Get all active quotes
  async getQuotes(options = {}) {
    try {
      const { 
        page = 1, 
        limit = 10, 
        category, 
        sortBy = 'recent' 
      } = options;
      
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        sortBy
      });
      
      if (category) {
        params.append('category', category);
      }
      
      const token = localStorage.getItem('token') || localStorage.getItem('adminToken');
      const headers = {
        'Content-Type': 'application/json',
      };
      
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      
      const response = await fetchWithTimeout(
        `${API_URL}/quotes?${params}`,
        {
          method: 'GET',
          headers
        },
        5000
      );
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error fetching quotes:', error);
      throw error;
    }
  },

  // Get random quote
  async getRandomQuote() {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('adminToken');
      const headers = {
        'Content-Type': 'application/json',
      };
      
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      
      const response = await fetchWithTimeout(
        `${API_URL}/quotes/random`,
        {
          method: 'GET',
          headers
        },
        5000
      );
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error fetching random quote:', error);
      throw error;
    }
  },

  // Get daily quote
  async getDailyQuote() {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('adminToken');
      const headers = {
        'Content-Type': 'application/json',
      };
      
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      
      const response = await fetchWithTimeout(
        `${API_URL}/quotes/daily`,
        {
          method: 'GET',
          headers
        },
        5000
      );
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error fetching daily quote:', error);
      throw error;
    }
  },

  // Get trending quotes
  async getTrendingQuotes(limit = 10) {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('adminToken');
      const headers = {
        'Content-Type': 'application/json',
      };
      
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      
      const response = await fetchWithTimeout(
        `${API_URL}/quotes/trending?limit=${limit}`,
        {
          method: 'GET',
          headers
        },
        5000
      );
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error fetching trending quotes:', error);
      throw error;
    }
  },

  // Create a new quote (for users)
  async createQuote(quoteData) {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('adminToken');
      
      if (!token) {
        throw new Error('Authentication required');
      }
      
      console.log('📤 Sending quote data:', quoteData);
      
      const response = await fetchWithTimeout(
        `${API_URL}/quotes`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(quoteData)
        },
        10000
      );
      
      console.log('📥 Response status:', response.status);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('❌ Quote creation failed:', errorData);
        
        if (errorData.errors && Array.isArray(errorData.errors)) {
          throw new Error(errorData.errors.join(', '));
        }
        
        throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
      }
      
      const result = await response.json();
      console.log('✅ Quote created successfully:', result);
      return result;
    } catch (error) {
      console.error('Error creating quote:', error);
      throw error;
    }
  },

  // Add reaction to a quote
  async addReaction(quoteId, reactionType) {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('adminToken');
      
      if (!token) {
        throw new Error('Authentication required');
      }
      
      const response = await fetchWithTimeout(
        `${API_URL}/quotes/${quoteId}/reactions`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ type: reactionType })
        },
        5000
      );
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error adding reaction:', error);
      throw error;
    }
  },

  // Get single quote by ID
  async getQuote(quoteId) {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('adminToken');
      const headers = {
        'Content-Type': 'application/json',
      };
      
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      
      const response = await fetchWithTimeout(
        `${API_URL}/quotes/${quoteId}`,
        {
          method: 'GET',
          headers
        },
        5000
      );
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error fetching quote:', error);
      throw error;
    }
  }
};

export default quoteService;
