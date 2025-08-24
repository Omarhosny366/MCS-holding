import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import './AttendeeSearch.css';

const AttendeeSearch = ({ selectedAttendees = [], onAttendeesChange, disabled = false }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [availableDepartments, setAvailableDepartments] = useState([]);
  
  const { getAuthHeaders } = useAuth();
  const searchRef = useRef(null);
  const dropdownRef = useRef(null);
  const debounceRef = useRef(null);

  // Department list
  const DEPARTMENTS = [
    'Human Resources',
    'Information Technology',
    'Finance', 
    'Marketing',
    'Sales',
    'Operations',
    'Legal',
    'Administration',
    'Executive',
    'Research & Development',
    'Customer Service',
    'Quality Assurance',
    'Procurement',
    'Business Development',
    'Other'
  ];

  // Search for users
  const searchUsers = async (query, department = '') => {
    if (query.length < 2) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams({
        q: query,
        limit: '10'
      });
      
      if (department) {
        params.append('department', department);
      }

      const response = await fetch(`/api/bookings/search-invitees?${params}`, {
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders()
        }
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          // Filter out already selected attendees
          const filteredResults = data.data.invitees.filter(user => 
            !selectedAttendees.some(attendee => attendee.email === user.email)
          );
          setSearchResults(filteredResults);
          setShowDropdown(true);
        }
      }
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setLoading(false);
    }
  };

  // Get suggested attendees by department
  const getSuggestedAttendees = async (department) => {
    if (!department) return;

    setLoading(true);
    try {
      const response = await fetch(`/api/bookings/suggested-attendees/${encodeURIComponent(department)}?limit=10`, {
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders()
        }
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          // Filter out already selected attendees
          const filteredResults = data.data.attendees.filter(user => 
            !selectedAttendees.some(attendee => attendee.email === user.email)
          );
          setSearchResults(filteredResults);
          setShowDropdown(true);
        }
      }
    } catch (error) {
      console.error('Get suggested attendees error:', error);
    } finally {
      setLoading(false);
    }
  };

  // Debounced search
  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      if (searchQuery.length >= 2) {
        searchUsers(searchQuery, selectedDepartment);
      } else {
        setSearchResults([]);
        setShowDropdown(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [searchQuery, selectedDepartment]);

  // Handle department filter change
  const handleDepartmentChange = (department) => {
    setSelectedDepartment(department);
    if (department && !searchQuery) {
      getSuggestedAttendees(department);
    }
  };

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Add attendee
  const addAttendee = (user) => {
    const newAttendee = {
      id: user.id,
      name: user.name,
      email: user.email,
      department: user.department,
      position: user.position,
      phone: user.phone
    };

    onAttendeesChange([...selectedAttendees, newAttendee]);
    setSearchQuery('');
    setSearchResults([]);
    setShowDropdown(false);
  };

  // Remove attendee
  const removeAttendee = (email) => {
    onAttendeesChange(selectedAttendees.filter(attendee => attendee.email !== email));
  };

  // Add external attendee (email only)
  const addExternalAttendee = () => {
    const email = searchQuery.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    
    // Check if already added
    if (selectedAttendees.some(attendee => attendee.email === email)) return;

    const externalAttendee = {
      id: `external_${Date.now()}`,
      name: email.split('@')[0], // Use email prefix as name
      email: email,
      department: 'External',
      position: 'External Guest',
      phone: '',
      isExternal: true
    };

    onAttendeesChange([...selectedAttendees, externalAttendee]);
    setSearchQuery('');
  };

  return (
    <div className="attendee-search" ref={dropdownRef}>
      <div className="search-header">
        <h4>
          <i className="fas fa-users"></i>
          Meeting Attendees
        </h4>
        <p className="search-hint">
          Search by name, email, or department. You can also invite external guests by email.
        </p>
      </div>

      {/* Department Filter */}
      <div className="department-filter">
        <label className="filter-label">
          <i className="fas fa-building"></i>
          Filter by Department
        </label>
        <select
          value={selectedDepartment}
          onChange={(e) => handleDepartmentChange(e.target.value)}
          className="department-select"
          disabled={disabled}
        >
          <option value="">All Departments</option>
          {DEPARTMENTS.map(dept => (
            <option key={dept} value={dept}>{dept}</option>
          ))}
        </select>
      </div>

      {/* Search Input */}
      <div className="search-input-container">
        <div className="search-input-wrapper">
          <i className="fas fa-search search-icon"></i>
          <input
            ref={searchRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => {
              if (searchResults.length > 0) setShowDropdown(true);
            }}
            className="search-input"
            placeholder="Search by name, email, or enter external email..."
            disabled={disabled}
          />
          {loading && (
            <div className="search-loading">
              <div className="loading-spinner-small"></div>
            </div>
          )}
        </div>

        {/* Add External Button */}
        {searchQuery && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(searchQuery) && (
          <button
            type="button"
            onClick={addExternalAttendee}
            className="btn btn-outline add-external-btn"
            disabled={disabled}
          >
            <i className="fas fa-user-plus"></i>
            Add External
          </button>
        )}
      </div>

      {/* Search Results Dropdown */}
      {showDropdown && searchResults.length > 0 && (
        <div className="search-dropdown">
          <div className="dropdown-header">
            <span className="results-count">
              {searchResults.length} result{searchResults.length !== 1 ? 's' : ''} found
            </span>
            {selectedDepartment && (
              <span className="filter-indicator">
                <i className="fas fa-filter"></i>
                {selectedDepartment}
              </span>
            )}
          </div>
          
          <div className="search-results">
            {searchResults.map(user => (
              <div
                key={user.id}
                className="search-result-item"
                onClick={() => addAttendee(user)}
              >
                <div className="user-avatar">
                  <i className="fas fa-user"></i>
                </div>
                <div className="user-info">
                  <div className="user-name">{user.name}</div>
                  <div className="user-details">
                    <span className="user-email">{user.email}</span>
                    <span className="user-department">{user.department}</span>
                    {user.position && (
                      <span className="user-position">{user.position}</span>
                    )}
                  </div>
                </div>
                <div className="add-button">
                  <i className="fas fa-plus"></i>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Selected Attendees */}
      {selectedAttendees.length > 0 && (
        <div className="selected-attendees">
          <div className="selected-header">
            <span className="selected-count">
              {selectedAttendees.length} attendee{selectedAttendees.length !== 1 ? 's' : ''} selected
            </span>
          </div>
          
          <div className="attendee-list">
            {selectedAttendees.map(attendee => (
              <div key={attendee.email} className={`attendee-card ${attendee.isExternal ? 'external' : ''}`}>
                <div className="attendee-avatar">
                  <i className={`fas ${attendee.isExternal ? 'fa-user-alt-slash' : 'fa-user'}`}></i>
                </div>
                <div className="attendee-info">
                  <div className="attendee-name">{attendee.name}</div>
                  <div className="attendee-details">
                    <span className="attendee-email">{attendee.email}</span>
                    {!attendee.isExternal && (
                      <>
                        <span className="attendee-department">{attendee.department}</span>
                        {attendee.position && (
                          <span className="attendee-position">{attendee.position}</span>
                        )}
                      </>
                    )}
                    {attendee.isExternal && (
                      <span className="external-tag">External Guest</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeAttendee(attendee.email)}
                  className="remove-attendee-btn"
                  disabled={disabled}
                  aria-label={`Remove ${attendee.name}`}
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {selectedAttendees.length === 0 && (
        <div className="empty-state">
          <i className="fas fa-users"></i>
          <p>No attendees selected yet</p>
          <p className="empty-hint">
            Search for colleagues or add external guests by email
          </p>
        </div>
      )}
    </div>
  );
};

export default AttendeeSearch;
