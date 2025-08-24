import React, { useState, useEffect } from 'react';
import './DepartmentFilter.css';

const DepartmentFilter = ({ 
  selectedAudience = { type: 'all' }, 
  onAudienceChange, 
  disabled = false,
  showLabel = true,
  compact = false 
}) => {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(false);

  // Department list (fallback)
  const DEFAULT_DEPARTMENTS = [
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

  // Load departments from API
  useEffect(() => {
    const loadDepartments = async () => {
      setLoading(true);
      try {
        const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
        const response = await fetch(`${apiUrl}/departments`, {
          headers: {
            'Content-Type': 'application/json'
          }
        });

        if (response.ok) {
          const data = await response.json();
          if (data.success && data.data?.departments) {
            // Map the departments data to the expected format
            const mappedDepartments = data.data.departments.map(dept => ({
              value: dept.name,
              label: dept.name,
              userCount: dept.employeeCount || 0
            }));
            setDepartments(mappedDepartments);
          } else {
            // Fallback to default departments
            setDepartments(DEFAULT_DEPARTMENTS.map(dept => ({ 
              value: dept, 
              label: dept, 
              userCount: 0 
            })));
          }
        } else {
          // Fallback to default departments
          setDepartments(DEFAULT_DEPARTMENTS.map(dept => ({ 
            value: dept, 
            label: dept, 
            userCount: 0 
          })));
        }
      } catch (error) {
        console.error('Error loading departments:', error);
        // Fallback to default departments
        setDepartments(DEFAULT_DEPARTMENTS.map(dept => ({ 
          value: dept, 
          label: dept, 
          userCount: 0 
        })));
      } finally {
        setLoading(false);
      }
    };

    loadDepartments();
  }, []);

  const handleTypeChange = (type) => {
    let newAudience = { type };
    
    if (type === 'department' && departments.length > 0) {
      newAudience.value = departments[0].value;
    } else if (type === 'departments') {
      newAudience.values = [];
    }
    
    onAudienceChange(newAudience);
  };

  const handleDepartmentChange = (department) => {
    onAudienceChange({
      type: 'department',
      value: department
    });
  };

  const handleMultipleDepartmentChange = (department, checked) => {
    const currentValues = selectedAudience.values || [];
    let newValues;
    
    if (checked) {
      newValues = [...currentValues, department];
    } else {
      newValues = currentValues.filter(d => d !== department);
    }
    
    onAudienceChange({
      type: 'departments',
      values: newValues
    });
  };

  const toggleAllDepartments = () => {
    const currentValues = selectedAudience.values || [];
    const allDepartmentValues = departments.map(d => d.value);
    const isAllSelected = allDepartmentValues.every(d => currentValues.includes(d));
    
    onAudienceChange({
      type: 'departments',
      values: isAllSelected ? [] : allDepartmentValues
    });
  };

  if (loading) {
    return (
      <div className={`department-filter ${compact ? 'compact' : ''}`}>
        {showLabel && (
          <label className="filter-label">
            <i className="fas fa-users"></i>
            Target Audience
          </label>
        )}
        <div className="loading-departments">
          <div className="loading-spinner-small"></div>
          <span>Loading departments...</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`department-filter ${compact ? 'compact' : ''}`}>
      {showLabel && (
        <label className="filter-label">
          <i className="fas fa-users"></i>
          Target Audience
        </label>
      )}
      
      <div className="audience-options">
        {/* All Users */}
        <label className="radio-label">
          <input
            type="radio"
            name="audience-type"
            value="all"
            checked={selectedAudience.type === 'all'}
            onChange={() => handleTypeChange('all')}
            disabled={disabled}
            className="radio-input"
          />
          <span className="radio-checkmark"></span>
          <span className="radio-text">
            <strong>All Users</strong>
            <span className="option-description">Send to everyone in the company</span>
          </span>
        </label>

        {/* Single Department */}
        <label className="radio-label">
          <input
            type="radio"
            name="audience-type"
            value="department"
            checked={selectedAudience.type === 'department'}
            onChange={() => handleTypeChange('department')}
            disabled={disabled}
            className="radio-input"
          />
          <span className="radio-checkmark"></span>
          <span className="radio-text">
            <strong>Single Department</strong>
            <span className="option-description">Send to one department</span>
          </span>
        </label>

        {selectedAudience.type === 'department' && (
          <div className="department-select-container">
            <select
              value={selectedAudience.value || ''}
              onChange={(e) => handleDepartmentChange(e.target.value)}
              className="department-select"
              disabled={disabled}
            >
              {departments.map(dept => (
                <option key={dept.value} value={dept.value}>
                  {dept.label} {dept.userCount > 0 ? `(${dept.userCount} users)` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Multiple Departments */}
        <label className="radio-label">
          <input
            type="radio"
            name="audience-type"
            value="departments"
            checked={selectedAudience.type === 'departments'}
            onChange={() => handleTypeChange('departments')}
            disabled={disabled}
            className="radio-input"
          />
          <span className="radio-checkmark"></span>
          <span className="radio-text">
            <strong>Multiple Departments</strong>
            <span className="option-description">Send to selected departments</span>
          </span>
        </label>

        {selectedAudience.type === 'departments' && (
          <div className="departments-multi-select">
            <div className="select-all-container">
              <button
                type="button"
                onClick={toggleAllDepartments}
                className="select-all-btn"
                disabled={disabled}
              >
                <i className="fas fa-check-double"></i>
                {((selectedAudience.values || []).length === departments.length) ? 'Deselect All' : 'Select All'}
              </button>
            </div>
            
            <div className="department-checkboxes">
              {departments.map(dept => (
                <label key={dept.value} className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={(selectedAudience.values || []).includes(dept.value)}
                    onChange={(e) => handleMultipleDepartmentChange(dept.value, e.target.checked)}
                    disabled={disabled}
                    className="checkbox-input"
                  />
                  <span className="checkbox-checkmark"></span>
                  <span className="checkbox-text">
                    {dept.label}
                    {dept.userCount > 0 && (
                      <span className="user-count">({dept.userCount} users)</span>
                    )}
                  </span>
                </label>
              ))}
            </div>

            {(selectedAudience.values || []).length > 0 && (
              <div className="selected-summary">
                <i className="fas fa-info-circle"></i>
                {selectedAudience.values.length} department{selectedAudience.values.length !== 1 ? 's' : ''} selected
              </div>
            )}
          </div>
        )}

        {/* User Role Filter */}
        <label className="radio-label">
          <input
            type="radio"
            name="audience-type"
            value="role"
            checked={selectedAudience.type === 'role'}
            onChange={() => handleTypeChange('role')}
            disabled={disabled}
            className="radio-input"
          />
          <span className="radio-checkmark"></span>
          <span className="radio-text">
            <strong>User Role</strong>
            <span className="option-description">Send to users by role</span>
          </span>
        </label>

        {selectedAudience.type === 'role' && (
          <div className="department-select-container">
            <select
              value={selectedAudience.value || 'user'}
              onChange={(e) => onAudienceChange({ type: 'role', value: e.target.value })}
              className="department-select"
              disabled={disabled}
            >
              <option value="user">Regular Users</option>
              <option value="admin">Administrators</option>
            </select>
          </div>
        )}
      </div>
    </div>
  );
};

export default DepartmentFilter;
