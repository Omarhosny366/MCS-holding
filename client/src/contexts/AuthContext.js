import React, { createContext, useState, useContext, useEffect } from 'react';

const AuthContext = createContext();

// Custom hook to use auth context
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  console.log('AuthProvider initializing...');
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const API_BASE = process.env.REACT_APP_API_BASE || '/api';

  // Initialize auth state on app load
  useEffect(() => {
    checkAuthState();
  }, []);

  const checkAuthState = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        // Try to refresh token using refresh cookie if available
        await tryRefreshToken();
        setLoading(false);
        return;
      }

      // Verify token with backend
      const response = await fetch(`${API_BASE}/auth/verify`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        credentials: 'include'
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          // Get full user data
          const userResponse = await fetch(`${API_BASE}/auth/me`, {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            credentials: 'include'
          });

          if (userResponse.ok) {
            const userData = await userResponse.json();
            if (userData.success) {
              setUser(userData.data.user);
              setIsAuthenticated(true);
            }
          }
        }
      } else if (response.status === 401) {
        // Token is invalid/expired, try to refresh
        const refreshed = await tryRefreshToken();
        if (!refreshed) {
          localStorage.removeItem('token');
          setUser(null);
          setIsAuthenticated(false);
        }
      } else {
        // Token is invalid
        localStorage.removeItem('token');
        setUser(null);
        setIsAuthenticated(false);
      }
    } catch (error) {
      console.error('Auth check error:', error);
      // Try refresh as fallback
      const refreshed = await tryRefreshToken();
      if (!refreshed) {
        localStorage.removeItem('token');
        setUser(null);
        setIsAuthenticated(false);
      }
    } finally {
      setLoading(false);
    }
  };

  // Try to refresh token using refresh cookie
  const tryRefreshToken = async () => {
    try {
      const response = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success && data.data.token) {
          localStorage.setItem('token', data.data.token);
          
          // Get user data with new token
          const userResponse = await fetch(`${API_BASE}/auth/me`, {
            headers: {
              'Authorization': `Bearer ${data.data.token}`,
              'Content-Type': 'application/json'
            },
            credentials: 'include'
          });

          if (userResponse.ok) {
            const userData = await userResponse.json();
            if (userData.success) {
              setUser(userData.data.user);
              setIsAuthenticated(true);
              return true;
            }
          }
        }
      }
    } catch (error) {
      console.error('Token refresh error:', error);
    }
    return false;
  };

  // Send OTP for signup
  const sendSignupOTP = async (userData) => {
    try {
      const response = await fetch(`${API_BASE}/auth/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify(userData)
      });

      const data = await response.json();
      
      if (response.ok && data.success) {
        return { success: true, data: data.data };
      } else {
        return { 
          success: false, 
          error: data.message || 'Failed to send verification code'
        };
      }
    } catch (error) {
      console.error('Signup OTP error:', error);
      return { 
        success: false, 
        error: 'Network error. Please check your connection.'
      };
    }
  };

  // Verify OTP and complete signup
  const verifySignupOTP = async (verificationData) => {
    try {
      const response = await fetch(`${API_BASE}/auth/verify-signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify(verificationData)
      });

      const data = await response.json();
      
      if (response.ok && data.success) {
        // Store token and set user
        localStorage.setItem('token', data.data.token);
        setUser(data.data.user);
        setIsAuthenticated(true);
        return { success: true, user: data.data.user };
      } else {
        return { 
          success: false, 
          error: data.message || 'Invalid verification code'
        };
      }
    } catch (error) {
      console.error('Signup verification error:', error);
      return { 
        success: false, 
        error: 'Network error. Please try again.'
      };
    }
  };

  // Send OTP for login
  const sendLoginOTP = async (email) => {
    try {
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ email })
      });

      const data = await response.json();
      
      if (response.ok && data.success) {
        return { success: true, data: data.data };
      } else {
        return { 
          success: false, 
          error: data.message || 'Failed to send verification code'
        };
      }
    } catch (error) {
      console.error('Login OTP error:', error);
      return { 
        success: false, 
        error: 'Network error. Please check your connection.'
      };
    }
  };

  // Verify OTP and login
  const verifyLoginOTP = async (email, otp) => {
    try {
      const response = await fetch(`${API_BASE}/auth/verify-login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ email, otp })
      });

      const data = await response.json();
      
      if (response.ok && data.success) {
        // Store token and set user
        localStorage.setItem('token', data.data.token);
        setUser(data.data.user);
        setIsAuthenticated(true);
        return { success: true, user: data.data.user };
      } else {
        return { 
          success: false, 
          error: data.message || 'Invalid verification code'
        };
      }
    } catch (error) {
      console.error('Login verification error:', error);
      return { 
        success: false, 
        error: 'Network error. Please try again.'
      };
    }
  };

  // Admin login with password (legacy)
  const adminLogin = async (email, password) => {
    try {
      const response = await fetch(`${API_BASE}/auth/admin-login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();
      
      if (response.ok && data.success) {
        // Store token and set user (use adminToken for consistency with api.js)
        localStorage.setItem('adminToken', data.data.token);
        localStorage.setItem('adminUser', JSON.stringify(data.data.user));
        setUser(data.data.user);
        setIsAuthenticated(true);
        return { success: true, user: data.data.user };
      } else {
        return { 
          success: false, 
          error: data.message || 'Invalid credentials'
        };
      }
    } catch (error) {
      console.error('Admin login error:', error);
      return { 
        success: false, 
        error: 'Network error. Please try again.'
      };
    }
  };

  // Logout
  const logout = async () => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('adminToken');
      if (token) {
        await fetch(`${API_BASE}/auth/logout`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          credentials: 'include'
        });
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Always clear local state for both regular and admin users
      localStorage.removeItem('token');
      localStorage.removeItem('adminToken');
      localStorage.removeItem('adminUser');
      setUser(null);
      setIsAuthenticated(false);
    }
  };

  // Update user profile
  const updateProfile = async (profileData) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE}/auth/profile`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify(profileData)
      });

      const data = await response.json();
      
      if (response.ok && data.success) {
        setUser(data.data.user);
        return { success: true, user: data.data.user };
      } else {
        return { 
          success: false, 
          error: data.message || 'Failed to update profile'
        };
      }
    } catch (error) {
      console.error('Profile update error:', error);
      return { 
        success: false, 
        error: 'Network error. Please try again.'
      };
    }
  };

  // Helper function to get auth headers
  const getAuthHeaders = () => {
    const token = localStorage.getItem('token');
    return token ? { 'Authorization': `Bearer ${token}` } : {};
  };

  // Helper function to check if user has specific role
  const hasRole = (role) => {
    return user && user.role === role;
  };

  // Helper function to check if user is in specific department
  const isInDepartment = (department) => {
    return user && user.department === department;
  };

  const value = {
    // State
    user,
    loading,
    isAuthenticated,
    
    // OTP Authentication methods
    sendSignupOTP,
    verifySignupOTP,
    sendLoginOTP,
    verifyLoginOTP,
    
    // Legacy admin authentication
    adminLogin,
    
    // User management
    logout,
    updateProfile,
    checkAuthState,
    
    // Utility methods
    getAuthHeaders,
    hasRole,
    isInDepartment
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};