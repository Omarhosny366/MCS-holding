import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import Header from '../../components/Layout/Header';
import Footer from '../../components/Layout/Footer';
import Modal from '../../components/Common/Modal';
import Loading from '../../components/Common/Loading';
import './ManageQuotes.css';

const ManageQuotes = () => {
  const [quotes, setQuotes] = useState([]);
  const [filteredQuotes, setFilteredQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedQuote, setSelectedQuote] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [formData, setFormData] = useState({
    text: '', author: '', category: 'motivational', status: 'active'
  });

  // Load quotes from real API
  const loadQuotes = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('adminToken');
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      const params = new URLSearchParams({
        limit: '50',
        page: '1',
        status: filterStatus === 'all' ? '' : filterStatus,
        search: searchTerm,
        sortBy: 'recent'
      });
      
      const response = await fetch(`${apiUrl}/quotes/admin/list?${params}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        const quotesData = data.data?.quotes || [];
        // Transform backend data to match frontend expectations
        const transformedQuotes = quotesData.map(quote => ({
          id: quote._id || quote.id,
          text: quote.text,
          author: quote.author,
          category: quote.category,
          status: quote.status,
          createdAt: quote.createdAt,
          createdBy: quote.createdBy?.name || quote.createdBy || 'Admin',
          reactions: quote.reactionCounts || { heart: 0, like: 0, star: 0, clap: 0 },
          totalReactions: quote.totalReactions || 0,
          views: quote.analytics?.views || 0
        }));
        setQuotes(transformedQuotes);
        setFilteredQuotes(transformedQuotes);
      } else {
        console.error('Failed to load quotes');
        setQuotes([]);
        setFilteredQuotes([]);
      }
    } catch (error) {
      console.error('Error loading quotes:', error);
      setQuotes([]);
      setFilteredQuotes([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuotes();
  }, []);

  // Filter quotes
  useEffect(() => {
    let filtered = quotes;
    if (filterStatus !== 'all') {
      filtered = filtered.filter(quote => quote.status === filterStatus);
    }
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      filtered = filtered.filter(quote =>
        (quote.text || '').toLowerCase().includes(searchLower) ||
        (quote.author || '').toLowerCase().includes(searchLower)
      );
    }
    setFilteredQuotes(filtered);
  }, [quotes, filterStatus, searchTerm]);

  const resetForm = () => {
    setFormData({ 
      text: '', 
      author: '', 
      category: 'motivational', 
      status: 'active' 
    });
  };

  const handleInputChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  }, []);

  const handleCancelModal = () => {
    setShowCreateModal(false);
  };

  const handleCancelDelete = () => {
    setShowDeleteModal(false);
  };

  const handleCreateQuote = () => {
    resetForm();
    setSelectedQuote(null);
    setShowCreateModal(true);
  };

  const handleEditQuote = (quote) => {
    setSelectedQuote(quote);
    setFormData({
      text: quote.text || '',
      author: quote.author || '',
      category: quote.category || 'motivational',
      status: quote.status || 'active'
    });
    setShowCreateModal(true);
  };

  const handleDeleteQuote = (quote) => {
    setSelectedQuote(quote);
    setShowDeleteModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    
    try {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        alert('Authentication required. Please log in.');
        return;
      }

      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      const quoteData = {
        text: formData.text,
        author: formData.author,
        category: formData.category,
        status: formData.status
      };

      if (selectedQuote) {
        // Update existing quote
        const response = await fetch(`${apiUrl}/quotes/admin/${selectedQuote.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(quoteData)
        });

        if (response.ok) {
          alert('Quote updated successfully!');
          setShowCreateModal(false);
          resetForm();
          setSelectedQuote(null);
          loadQuotes(); // Reload the list
        } else {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to update quote');
        }
      } else {
        // Create new quote
        const response = await fetch(`${apiUrl}/quotes`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(quoteData)
        });

        if (response.ok) {
          alert('Quote created successfully!');
          setShowCreateModal(false);
          resetForm();
          loadQuotes(); // Reload the list
        } else {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to create quote');
        }
      }
    } catch (error) {
      console.error('Error creating quote:', error);
      alert(`Error creating quote: ${error.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    setSubmitting(true);
    try {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        alert('Authentication required. Please log in.');
        return;
      }

      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      const response = await fetch(`${apiUrl}/quotes/${selectedQuote.id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        setQuotes(prev => prev.filter(q => q.id !== selectedQuote.id));
        setShowDeleteModal(false);
        setSelectedQuote(null);
        alert('Quote deleted successfully!');
        loadQuotes(); // Reload the list
      } else {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete quote');
      }
    } catch (error) {
      console.error('Error deleting quote:', error);
      alert(`Error deleting quote: ${error.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const toggleQuoteStatus = async (quote) => {
    try {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        alert('Authentication required. Please log in.');
        return;
      }

      const newStatus = quote.status === 'active' ? 'inactive' : 'active';
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      
      const response = await fetch(`${apiUrl}/quotes/${quote.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          status: newStatus
        })
      });

      if (response.ok) {
        setQuotes(prev => prev.map(q => q.id === quote.id ? { ...q, status: newStatus } : q));
        alert(`Quote ${newStatus === 'active' ? 'activated' : 'deactivated'} successfully!`);
      } else {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to update quote status');
      }
    } catch (error) {
      console.error('Error updating quote status:', error);
      alert(`Error updating quote: ${error.message}`);
    }
  };

  const getStatusColor = (status) => status === 'active' ? 'success' : 'secondary';

  // Safe date formatting function
  const formatDate = (dateValue) => {
    if (!dateValue) return 'N/A';
    
    // Handle both Date objects and string dates
    const date = dateValue instanceof Date ? dateValue : new Date(dateValue);
    
    // Check if date is valid
    if (isNaN(date.getTime())) {
      return 'Invalid Date';
    }
    
    return date.toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="manage-quotes">
        <Header />
        <Loading text="Loading quotes..." />
        <Footer />
      </div>
    );
  }

  return (
    <div className="manage-quotes">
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
                  <span>Manage Quotes</span>
                </div>
                <h1 className="page-title">
                  <i className="fas fa-quote-left"></i>
                  Motivational Quotes Management
                </h1>
                <p className="page-subtitle">
                  Add, edit, and moderate motivational quotes and user reactions
                </p>
              </div>
              <div className="header-actions">
                <button onClick={handleCreateQuote} className="btn btn-accent" disabled={submitting}>
                  <i className="fas fa-plus"></i>
                  Add Quote
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="admin-filters">
          <div className="container">
            <div className="filter-controls">
              <div className="search-section">
                <div className="search-box">
                  <i className="fas fa-search"></i>
                  <input
                    type="text" placeholder="Search quotes..." value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)} className="search-input"
                  />
                </div>
              </div>
              <div className="filter-section">
                <label className="filter-label">Status:</label>
                <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="filter-select">
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        <section className="admin-content">
          <div className="container">
            <div className="content-header">
              <h2>Motivational Quotes ({filteredQuotes.length})</h2>
            </div>

            {filteredQuotes.length > 0 ? (
              <div className="quotes-list">
                {filteredQuotes.map((quote) => (
                  <div key={quote.id} className="quote-item">
                    <div className="quote-header">
                      <div className="quote-meta">
                        <div className="quote-badges">
                          <span className={`badge badge-${getStatusColor(quote.status)}`}>
                            {quote.status.charAt(0).toUpperCase() + quote.status.slice(1)}
                          </span>
                          <span className="badge badge-accent">
                            {quote.category.charAt(0).toUpperCase() + quote.category.slice(1)}
                          </span>
                        </div>
                      </div>
                      <div className="quote-actions">
                        <button
                          onClick={() => toggleQuoteStatus(quote)}
                          className={`btn btn-sm ${quote.status === 'active' ? 'btn-warning' : 'btn-success'}`}
                          disabled={submitting}
                          title={quote.status === 'active' ? 'Deactivate' : 'Activate'}
                        >
                          <i className={`fas fa-${quote.status === 'active' ? 'eye-slash' : 'eye'}`}></i>
                        </button>
                        <button
                          onClick={() => handleEditQuote(quote)}
                          className="btn btn-sm btn-outline"
                          disabled={submitting}
                          title="Edit Quote"
                        >
                          <i className="fas fa-edit"></i>
                        </button>
                        <button onClick={() => handleDeleteQuote(quote)} className="btn btn-sm btn-error" disabled={submitting}>
                          <i className="fas fa-trash"></i>
                        </button>
                      </div>
                    </div>

                    <div className="quote-content">
                      <blockquote className="quote-text">
                        <i className="fas fa-quote-left quote-icon"></i>
                        {quote.text || 'No quote text available'}
                      </blockquote>
                      <div className="quote-author">— {quote.author || 'Unknown Author'}</div>
                    </div>

                    <div className="quote-reactions">
                      <h4>User Reactions:</h4>
                      <div className="reactions-grid">
                        <div className="reaction-item">
                          <i className="fas fa-heart"></i>
                          <span>{quote.reactions?.heart || 0}</span>
                          <small>Hearts</small>
                        </div>
                        <div className="reaction-item">
                          <i className="fas fa-thumbs-up"></i>
                          <span>{quote.reactions?.like || 0}</span>
                          <small>Likes</small>
                        </div>
                        <div className="reaction-item">
                          <i className="fas fa-star"></i>
                          <span>{quote.reactions?.star || 0}</span>
                          <small>Stars</small>
                        </div>
                        <div className="reaction-item">
                          <i className="fas fa-hands-clapping"></i>
                          <span>{quote.reactions?.clap || 0}</span>
                          <small>Claps</small>
                        </div>
                      </div>
                    </div>

                    <div className="quote-footer">
                      <div className="quote-info">
                        <span><i className="fas fa-user"></i> {quote.createdBy || 'Unknown'}</span>
                        <span><i className="fas fa-calendar"></i> {formatDate(quote.createdAt)}</span>
                      </div>
                      <div className="quote-stats">
                        <span><i className="fas fa-eye"></i> {quote.views || 0} views</span>
                        <span><i className="fas fa-heart"></i> {quote.totalReactions || 0} reactions</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="no-quotes">
                <div className="no-content-icon">
                  <i className="fas fa-quote-left"></i>
                </div>
                <h3>No Quotes Found</h3>
                <p>Add your first motivational quote or adjust your search criteria.</p>
                <button onClick={handleCreateQuote} className="btn btn-accent">
                  <i className="fas fa-plus"></i>
                  Add Quote
                </button>
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />

      {/* Modals */}
      {showCreateModal && (
        <Modal
          isOpen={showCreateModal}
          onClose={() => !submitting && setShowCreateModal(false)}
          title={selectedQuote ? 'Edit Quote' : 'Add New Quote'}
          size="large"
        >
          <form onSubmit={handleSubmit} className="quote-form">
            <div className="form-group">
              <label htmlFor="text" className="form-label required">Quote Text</label>
              <textarea
                id="text" 
                name="text"
                value={formData.text}
                onChange={handleInputChange}
                className="form-control form-textarea" 
                placeholder="Enter the motivational quote..."
                rows="4" 
                autoComplete="off"
                required 
                disabled={submitting}
              />
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="author" className="form-label required">Author</label>
                <input
                  type="text" 
                  id="author" 
                  name="author"
                  value={formData.author}
                  onChange={handleInputChange}
                  className="form-control"
                  placeholder="Quote author" 
                  autoComplete="off"
                  required 
                  disabled={submitting}
                />
              </div>

              <div className="form-group">
                <label htmlFor="category" className="form-label">Category</label>
                <select
                  id="category" 
                  name="category" 
                  value={formData.category}
                  onChange={handleInputChange}
                  className="form-control" 
                  disabled={submitting}
                >
                  <option value="motivational">Motivational</option>
                  <option value="productivity">Productivity</option>
                  <option value="leadership">Leadership</option>
                  <option value="teamwork">Teamwork</option>
                  <option value="success">Success</option>
                </select>
              </div>
            </div>

            <div className="form-actions">
              <button type="button" onClick={handleCancelModal} className="btn btn-outline" disabled={submitting}>
                Cancel
              </button>
              <button type="submit" className="btn btn-accent" disabled={submitting}>
                {submitting ? (
                  <>
                    <div className="loading-spinner"></div>
                    {selectedQuote ? 'Updating Quote...' : 'Adding Quote...'}
                  </>
                ) : (
                  <>
                    <i className={`fas fa-${selectedQuote ? 'save' : 'plus'}`}></i>
                    {selectedQuote ? 'Update Quote' : 'Add Quote'}
                  </>
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showDeleteModal && (
        <Modal
          isOpen={showDeleteModal}
          onClose={() => !submitting && setShowDeleteModal(false)}
          title="Delete Quote"
        >
          <div className="delete-confirmation">
            <div className="delete-icon">
              <i className="fas fa-exclamation-triangle"></i>
            </div>
            <h3>Are you sure?</h3>
            <p>This will permanently delete this motivational quote and all its reactions. This action cannot be undone.</p>
            <div className="quote-preview">
              <blockquote>"{selectedQuote?.text}"</blockquote>
              <cite>— {selectedQuote?.author}</cite>
            </div>
            <div className="form-actions">
              <button onClick={handleCancelDelete} className="btn btn-outline" disabled={submitting}>
                Cancel
              </button>
              <button onClick={confirmDelete} className="btn btn-error" disabled={submitting}>
                {submitting ? (
                  <>
                    <div className="loading-spinner"></div>
                    Deleting...
                  </>
                ) : (
                  <>
                    <i className="fas fa-trash"></i>
                    Delete Quote
                  </>
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default ManageQuotes;
