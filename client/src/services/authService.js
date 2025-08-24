import { apiRequest } from './api';

// Authentication Service
class AuthService {
  constructor() {
    this.TOKEN_KEY = 'adminToken';
    this.USER_KEY = 'adminUser';
  }

  // Login user
  async login(email, password) {
    try {
      const response = await apiRequest.post('/auth/login', {
        email,
        password
      });

      if (response.success) {
        const { user, token } = response.data;
        
        // Store token and user data
        localStorage.setItem(this.TOKEN_KEY, token);
        localStorage.setItem(this.USER_KEY, JSON.stringify(user));
        
        return { success: true, user, token };
      }
      
      return { success: false, message: response.message };
    } catch (error) {
      return { 
        success: false, 
        message: error.message || 'Login failed' 
      };
    }
  }

  // Register new user
  async register(userData) {
    try {
      const response = await apiRequest.post('/auth/register', userData);

      if (response.success) {
        const { user, token } = response.data;
        
        // Store token and user data
        localStorage.setItem(this.TOKEN_KEY, token);
        localStorage.setItem(this.USER_KEY, JSON.stringify(user));
        
        return { success: true, user, token };
      }
      
      return { success: false, message: response.message };
    } catch (error) {
      return { 
        success: false, 
        message: error.message || 'Registration failed' 
      };
    }
  }

  // Logout user
  async logout() {
    try {
      await apiRequest.post('/auth/logout');
    } catch (error) {
      console.error('Logout API call failed:', error);
    } finally {
      // Always clear local storage
      localStorage.removeItem(this.TOKEN_KEY);
      localStorage.removeItem(this.USER_KEY);
    }
  }

  // Get current user profile
  async getCurrentUser() {
    try {
      const response = await apiRequest.get('/auth/me');
      
      if (response.success) {
        const user = response.data.user;
        localStorage.setItem(this.USER_KEY, JSON.stringify(user));
        return { success: true, user };
      }
      
      return { success: false, message: response.message };
    } catch (error) {
      return { 
        success: false, 
        message: error.message || 'Failed to get user profile' 
      };
    }
  }

  // Update user profile
  async updateProfile(profileData) {
    try {
      const response = await apiRequest.put('/auth/profile', profileData);
      
      if (response.success) {
        const user = response.data.user;
        localStorage.setItem(this.USER_KEY, JSON.stringify(user));
        return { success: true, user };
      }
      
      return { success: false, message: response.message };
    } catch (error) {
      return { 
        success: false, 
        message: error.message || 'Profile update failed' 
      };
    }
  }

  // Change password
  async changePassword(currentPassword, newPassword) {
    try {
      const response = await apiRequest.put('/auth/password', {
        currentPassword,
        newPassword
      });
      
      return { 
        success: response.success, 
        message: response.message 
      };
    } catch (error) {
      return { 
        success: false, 
        message: error.message || 'Password change failed' 
      };
    }
  }

  // Verify token
  async verifyToken() {
    try {
      const response = await apiRequest.get('/auth/verify');
      return { success: response.success, user: response.data.user };
    } catch (error) {
      return { success: false, message: error.message };
    }
  }

  // Refresh token
  async refreshToken() {
    try {
      const response = await apiRequest.post('/auth/refresh');
      
      if (response.success) {
        const { token } = response.data;
        localStorage.setItem(this.TOKEN_KEY, token);
        return { success: true, token };
      }
      
      return { success: false, message: response.message };
    } catch (error) {
      return { 
        success: false, 
        message: error.message || 'Token refresh failed' 
      };
    }
  }

  // Check if user is authenticated
  isAuthenticated() {
    const token = localStorage.getItem(this.TOKEN_KEY);
    const user = localStorage.getItem(this.USER_KEY);
    return !!(token && user);
  }

  // Get stored token
  getToken() {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  // Get stored user
  getUser() {
    const userStr = localStorage.getItem(this.USER_KEY);
    try {
      return userStr ? JSON.parse(userStr) : null;
    } catch (error) {
      console.error('Error parsing user data:', error);
      return null;
    }
  }

  // Check if user is admin
  isAdmin() {
    const user = this.getUser();
    return user && user.role === 'admin';
  }

  // Check if user has specific role
  hasRole(role) {
    const user = this.getUser();
    return user && user.role === role;
  }

  // Get user permissions (can be extended)
  getUserPermissions() {
    const user = this.getUser();
    if (!user) return [];

    const basePermissions = ['read'];
    
    if (user.role === 'admin') {
      return [...basePermissions, 'create', 'update', 'delete', 'manage_users'];
    }
    
    return basePermissions;
  }

  // Clear all auth data
  clearAuth() {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
  }
}

// Create and export singleton instance
const authService = new AuthService();
export default authService;

// Export individual methods for convenience
export const {
  login,
  register,
  logout,
  getCurrentUser,
  updateProfile,
  changePassword,
  verifyToken,
  refreshToken,
  isAuthenticated,
  getToken,
  getUser,
  isAdmin,
  hasRole,
  getUserPermissions,
  clearAuth
} = authService;