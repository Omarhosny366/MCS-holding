import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import Header from '../../components/Layout/Header';
import Footer from '../../components/Layout/Footer';
import Modal from '../../components/Common/Modal';
import Loading from '../../components/Common/Loading';
import './ManageDepartments.css';

const ManageDepartments = () => {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showDepartmentModal, setShowDepartmentModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    code: '',
    status: 'active'
  });

  // Load departments from API
  const loadDepartments = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('adminToken');
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      
      const response = await fetch(`${apiUrl}/admin/departments`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setDepartments(data.data?.departments || []);
      } else {
        console.error('Failed to load departments');
      }
    } catch (error) {
      console.error('Error loading departments:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDepartments();
  }, []);

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      code: '',
      status: 'active'
    });
  };

  const handleInputChange = useCallback((e) => {
    const { name, value } = e.target;
    const processedValue = name === 'code' ? value.toUpperCase() : value;
    setFormData(prev => ({ ...prev, [name]: processedValue }));
  }, []);

  const handleCreateDepartment = () => {
    resetForm();
    setSelectedDepartment(null);
    setShowDepartmentModal(true);
  };

  const handleEditDepartment = (department) => {
    setSelectedDepartment(department);
    setFormData({
      name: department.name || '',
      description: department.description || '',
      code: department.code || '',
      status: department.status || 'active'
    });
    setShowDepartmentModal(true);
  };

  const handleDeleteDepartment = (department) => {
    setSelectedDepartment(department);
    setShowDeleteModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    
    try {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        throw new Error('Authentication required');
      }

      // Get values from form data
      const name = formData.name.trim();
      const description = formData.description.trim();
      const code = formData.code.trim().toUpperCase();
      const status = formData.status;

      // Validation
      if (!name) {
        throw new Error('Department name is required');
      }
      if (!code) {
        throw new Error('Department code is required');
      }

      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      const departmentData = {
        name,
        description,
        code,
        status
      };

      if (selectedDepartment) {
        // Update existing department
        const response = await fetch(`${apiUrl}/admin/departments/${selectedDepartment._id}`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(departmentData)
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to update department');
        }

        if (window.showNotification) {
          window.showNotification('Department updated successfully!', 'success');
        } else {
          alert('Department updated successfully!');
        }
      } else {
        // Create new department
        const response = await fetch(`${apiUrl}/admin/departments`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(departmentData)
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to create department');
        }

        if (window.showNotification) {
          window.showNotification('Department created successfully!', 'success');
        } else {
          alert('Department created successfully!');
        }
      }
      
      // Reload departments and close modal
      await loadDepartments();
      setShowDepartmentModal(false);
      resetForm();
      
    } catch (error) {
      console.error('Error submitting department:', error);
      if (window.showNotification) {
        window.showNotification(error.message, 'error');
      } else {
        alert(error.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    setSubmitting(true);
    try {
      const token = localStorage.getItem('adminToken');
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      
      const response = await fetch(`${apiUrl}/admin/departments/${selectedDepartment._id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete department');
      }
      
      // Update local state and reload
      await loadDepartments();
      setShowDeleteModal(false);
      setSelectedDepartment(null);
      
      if (window.showNotification) {
        window.showNotification('Department deleted successfully!', 'success');
      } else {
        alert('Department deleted successfully!');
      }
    } catch (error) {
      console.error('Error deleting department:', error);
      if (window.showNotification) {
        window.showNotification(error.message, 'error');
      } else {
        alert('Error deleting department');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      active: 'success',
      inactive: 'secondary'
    };
    return colors[status] || 'secondary';
  };

  if (loading) {
    return (
      <div className="manage-departments">
        <Header />
        <Loading text="Loading departments..." />
        <Footer />
      </div>
    );
  }

  return (
    <div className="manage-departments">
      <Header />

      <main className="admin-main">
        <section className="admin-header">
          <div className="container">
            <div className="header-content">
              <div className="header-text">
                <div className="breadcrumb">
                  <Link to="/admin" className="breadcrumb-link">
                    <i className="fas fa-tachometer-alt"></i>
                    Admin Dashboard
                  </Link>
                  <i className="fas fa-chevron-right"></i>
                  <span>Manage Departments</span>
                </div>
                <h1 className="page-title">
                  <i className="fas fa-building"></i>
                  Department Management
                </h1>
                <p className="page-subtitle">
                  Manage company departments and organizational structure
                </p>
              </div>
              <div className="header-actions">
                <button onClick={handleCreateDepartment} className="btn btn-accent">
                  <i className="fas fa-plus"></i>
                  Add Department
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="admin-content">
          <div className="container">
            <div className="content-header">
              <h2>Company Departments ({departments.length})</h2>
              <p>Manage departments that appear in the employee signup process</p>
            </div>

            {departments.length > 0 ? (
              <div className="departments-grid">
                {departments.map((department) => (
                  <div key={department._id} className="department-card">
                    <div className="department-header">
                      <div className="department-info">
                        <h3>{department.name}</h3>
                        <span className="department-code">{department.code}</span>
                      </div>
                      <div className="department-actions">
                        <span className={`badge badge-${getStatusColor(department.status)}`}>
                          {department.status}
                        </span>
                        <div className="action-buttons">
                          <button 
                            onClick={() => handleEditDepartment(department)} 
                            className="btn btn-sm btn-outline"
                            title="Edit Department"
                          >
                            <i className="fas fa-edit"></i>
                          </button>
                          <button 
                            onClick={() => handleDeleteDepartment(department)} 
                            className="btn btn-sm btn-outline btn-error"
                            title="Delete Department"
                          >
                            <i className="fas fa-trash"></i>
                          </button>
                        </div>
                      </div>
                    </div>
                    
                    {department.description && (
                      <div className="department-description">
                        <p>{department.description}</p>
                      </div>
                    )}

                    <div className="department-stats">
                      <div className="stat-item">
                        <i className="fas fa-users"></i>
                        <span>{department.employeeCount || 0} employees</span>
                      </div>
                      <div className="stat-item">
                        <i className="fas fa-calendar"></i>
                        <span>
                          Created {new Date(department.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <i className="fas fa-building"></i>
                <h3>No Departments Found</h3>
                <p>Get started by creating your first department</p>
                <button onClick={handleCreateDepartment} className="btn btn-primary">
                  <i className="fas fa-plus"></i>
                  Add First Department
                </button>
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />

      {/* Department Modal */}
      {showDepartmentModal && (
        <Modal
          isOpen={showDepartmentModal}
          onClose={() => setShowDepartmentModal(false)}
          title={selectedDepartment ? 'Edit Department' : 'Add New Department'}
        >
          <form onSubmit={handleSubmit} className="department-form">
            <div className="form-group">
              <label className="form-label required">Department Name</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                className="form-control"
                placeholder="e.g., Human Resources, Information Technology"
                required
                disabled={submitting}
              />
            </div>

            <div className="form-group">
              <label className="form-label required">Department Code</label>
              <input
                type="text"
                name="code"
                value={formData.code}
                onChange={handleInputChange}
                className="form-control"
                placeholder="e.g., HR, IT, FIN"
                maxLength={10}
                required
                disabled={submitting}
              />
              <small className="form-hint">Short code used for identification (max 10 characters)</small>
            </div>

            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                className="form-control"
                rows="3"
                placeholder="Brief description of the department..."
                disabled={submitting}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Status</label>
              <select
                name="status"
                value={formData.status}
                onChange={handleInputChange}
                className="form-control"
                disabled={submitting}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
              <small className="form-hint">
                Inactive departments won't appear in the signup form
              </small>
            </div>

            <div className="form-actions">
              <button
                type="button"
                onClick={() => setShowDepartmentModal(false)}
                className="btn btn-outline"
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
              >
                {submitting ? 'Saving...' : (selectedDepartment ? 'Update Department' : 'Create Department')}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && selectedDepartment && (
        <Modal
          isOpen={showDeleteModal}
          onClose={() => setShowDeleteModal(false)}
          title="Delete Department"
        >
          <div className="delete-confirmation">
            <div className="warning-icon">
              <i className="fas fa-exclamation-triangle"></i>
            </div>
            <h3>Are you sure?</h3>
            <p>
              You are about to delete the department <strong>{selectedDepartment.name}</strong>.
              This action cannot be undone.
            </p>
            <div className="form-actions">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="btn btn-outline"
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="btn btn-error"
                disabled={submitting}
              >
                {submitting ? 'Deleting...' : 'Delete Department'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default ManageDepartments;
