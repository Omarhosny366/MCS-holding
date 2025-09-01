import React, { useState, useEffect, useRef } from 'react';
import './UserSearchSelector.css';

const UserSearchSelector = ({ selectedUsers, onUsersChange, maxUsers = 10 }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [showDepartmentUsers, setShowDepartmentUsers] = useState(false);
  const searchInputRef = useRef(null);
  const resultsRef = useRef(null);

  // Load departments on mount
  useEffect(() => {
    loadDepartments();
  }, []);

  // Handle search with debouncing
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchTerm.length >= 2) {
        searchUsers();
      } else {
        setSearchResults([]);
        setShowResults(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchTerm, selectedDepartment]);

  // Handle clicks outside to close dropdowns
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (resultsRef.current && !resultsRef.current.contains(event.target) &&
          searchInputRef.current && !searchInputRef.current.contains(event.target)) {
        setShowResults(false);
        setShowDepartmentUsers(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadDepartments = async () => {
    try {
      const response = await fetch('/api/departments/list', {
        credentials: 'include'
      });
      const result = await response.json();
      
      if (result.success) {
        setDepartments(result.data);
      }
    } catch (error) {
      console.error('Error loading departments:', error);
    }
  };

  const searchUsers = async () => {
    if (!searchTerm.trim()) return;

    try {
      setIsSearching(true);
      const params = new URLSearchParams({
        q: searchTerm.trim(),
        limit: '20'
      });

      if (selectedDepartment) {
        params.append('department', selectedDepartment);
      }

      const response = await fetch(`/api/users/search?${params}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}` // Add token if available
        },
        credentials: 'include'
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const result = await response.json();
      
      if (result.success && result.data && result.data.users) {
        // Filter out already selected users
        const selectedUserIds = selectedUsers.map(user => user.id);
        const filteredResults = result.data.users.filter(
          user => !selectedUserIds.includes(user.id)
        );
        setSearchResults(filteredResults);
        setShowResults(true);
      } else {
        console.warn('Search returned no users or unexpected format:', result);
        setSearchResults([]);
        setShowResults(false);
      }
    } catch (error) {
      console.error('Error searching users:', error);
      setSearchResults([]);
      setShowResults(false);
    } finally {
      setIsSearching(false);
    }
  };

  const loadDepartmentUsers = async (department) => {
    try {
      setIsSearching(true);
      const response = await fetch(`/api/users/by-department/${encodeURIComponent(department)}?limit=50`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}` // Add token if available
        },
        credentials: 'include'
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const result = await response.json();
      
      if (result.success && result.data && result.data.users) {
        const selectedUserIds = selectedUsers.map(user => user.id);
        const filteredResults = result.data.users.filter(
          user => !selectedUserIds.includes(user.id)
        );
        setSearchResults(filteredResults);
        setShowDepartmentUsers(true);
        setShowResults(false);
      } else {
        console.warn('Department users returned no data or unexpected format:', result);
        setSearchResults([]);
        setShowDepartmentUsers(false);
      }
    } catch (error) {
      console.error('Error loading department users:', error);
      setSearchResults([]);
      setShowDepartmentUsers(false);
    } finally {
      setIsSearching(false);
    }
  };

  const handleUserSelect = (user) => {
    if (selectedUsers.length >= maxUsers) {
      alert(`Maximum ${maxUsers} users can be selected`);
      return;
    }

    const newSelectedUsers = [...selectedUsers, user];
    onUsersChange(newSelectedUsers);
    
    // Clear search
    setSearchTerm('');
    setSearchResults([]);
    setShowResults(false);
    setShowDepartmentUsers(false);
  };

  const handleUserRemove = (userId) => {
    const newSelectedUsers = selectedUsers.filter(user => user.id !== userId);
    onUsersChange(newSelectedUsers);
  };

  const handleDepartmentSelect = (department) => {
    setSelectedDepartment(department.name);
    loadDepartmentUsers(department.name);
  };

  const clearDepartmentFilter = () => {
    setSelectedDepartment('');
    setShowDepartmentUsers(false);
  };

  return (
    <div className="user-search-selector">
      <div className="search-header">
        <label className="search-label">
          <i className="fas fa-users"></i>
          Invite Attendees (Optional)
        </label>
        <span className="user-count">
          {selectedUsers.length}/{maxUsers} selected
        </span>
      </div>

      {/* Search Input */}
      <div className="search-input-container">
        <div className="search-input-wrapper">
          <i className="fas fa-search search-icon"></i>
          <input
            ref={searchInputRef}
            type="text"
            className="search-input"
            placeholder="Search employees by name, email, or position..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onFocus={() => {
              if (searchResults.length > 0) {
                setShowResults(true);
              }
            }}
          />
          {isSearching && (
            <div className="search-loading">
              <i className="fas fa-spinner fa-spin"></i>
            </div>
          )}
        </div>
      </div>

      {/* Department Filter */}
      <div className="department-filter">
        <div className="department-chips">
          <span className="filter-label">Quick select by department:</span>
          {departments.slice(0, 6).map((dept) => (
            <button
              key={dept.id}
              className={`department-chip ${selectedDepartment === dept.name ? 'active' : ''}`}
              onClick={() => handleDepartmentSelect(dept)}
            >
              {dept.name}
            </button>
          ))}
          {selectedDepartment && (
            <button className="clear-filter" onClick={clearDepartmentFilter}>
              <i className="fas fa-times"></i>
              Clear filter
            </button>
          )}
        </div>
      </div>

      {/* Search Results Dropdown */}
      {(showResults || showDepartmentUsers) && searchResults.length > 0 && (
        <div ref={resultsRef} className="search-results">
          <div className="results-header">
            <span>
              {showDepartmentUsers ? `${selectedDepartment} Department` : 'Search Results'}
            </span>
            <span className="results-count">{searchResults.length} found</span>
          </div>
          <div className="results-list">
            {searchResults.map((user) => (
              <div
                key={user.id}
                className="result-item"
                onClick={() => handleUserSelect(user)}
              >
                <div className="user-avatar">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="user-info">
                  <div className="user-name">{user.name}</div>
                  <div className="user-details">
                    <span className="user-email">{user.email}</span>
                    {user.position && (
                      <span className="user-position"> • {user.position}</span>
                    )}
                  </div>
                  <div className="user-department">{user.department}</div>
                </div>
                <div className="select-button">
                  <i className="fas fa-plus"></i>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Selected Users */}
      {selectedUsers.length > 0 && (
        <div className="selected-users">
          <div className="selected-header">
            <span>Selected Attendees ({selectedUsers.length})</span>
          </div>
          <div className="selected-list">
            {selectedUsers.map((user) => (
              <div key={user.id} className="selected-user">
                <div className="selected-user-avatar">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="selected-user-info">
                  <div className="selected-user-name">{user.name}</div>
                  <div className="selected-user-email">{user.email}</div>
                </div>
                <button
                  className="remove-button"
                  onClick={() => handleUserRemove(user.id)}
                  title="Remove user"
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* No results message */}
      {showResults && searchResults.length === 0 && searchTerm.length >= 2 && !isSearching && (
        <div className="no-results">
          <i className="fas fa-search"></i>
          <p>No employees found for "{searchTerm}"</p>
          <small>Try searching by name, email, or position</small>
        </div>
      )}

      {/* Help text */}
      <div className="search-help">
        <i className="fas fa-info-circle"></i>
        <span>Search for employees to invite them to your meeting. They'll receive calendar invitations automatically.</span>
      </div>
    </div>
  );
};

export default UserSearchSelector;
