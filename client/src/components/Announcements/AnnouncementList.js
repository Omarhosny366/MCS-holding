import React, { useState, useEffect } from 'react';
import AnnouncementCard from './AnnouncementCard';
import './AnnouncementList.css';

const AnnouncementList = ({ announcements = [], showFilters = false }) => {
  const [filter, setFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');

  // Debounce search term
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Enhanced search logic
  const searchInText = (text, searchTerms) => {
    if (!text || !searchTerms.length) return true;
    const lowerText = text.toLowerCase();
    return searchTerms.every(term => lowerText.includes(term));
  };

  // Filter announcements
  const filteredAnnouncements = announcements.filter(announcement => {
    // Enhanced search filter
    if (debouncedSearchTerm.trim()) {
      const searchTerms = debouncedSearchTerm.toLowerCase().trim().split(/\s+/);
      
      const titleMatch = searchInText(announcement.title, searchTerms);
      const contentMatch = searchInText(announcement.content, searchTerms);
      const authorMatch = announcement.author ? 
        searchInText(typeof announcement.author === 'object' ? announcement.author.name : announcement.author, searchTerms) : 
        false;
      
      if (!titleMatch && !contentMatch && !authorMatch) {
        return false;
      }
    }

    // Priority filter
    if (filter === 'all') return true;
    return announcement.priority === filter;
  });

  // Sort announcements
  const sortedAnnouncements = [...filteredAnnouncements].sort((a, b) => {
    switch (sortBy) {
      case 'newest':
        return new Date(b.createdAt) - new Date(a.createdAt);
      case 'oldest':
        return new Date(a.createdAt) - new Date(b.createdAt);
      case 'priority':
        const priorityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
        return priorityOrder[b.priority] - priorityOrder[a.priority];
      case 'alphabetical':
        return a.title.localeCompare(b.title);
      default:
        return 0;
    }
  });

  if (announcements.length === 0) {
    return (
      <div className="announcement-list-empty">
        <div className="empty-icon">
          <i className="fas fa-bullhorn"></i>
        </div>
        <h3>No Announcements Yet</h3>
        <p>Stay tuned for important company updates and news.</p>
      </div>
    );
  }

  return (
    <div className="announcement-list-container">
      {/* Filters and Search */}
      {showFilters && (
        <div className="announcement-filters">
          <div className="filter-row">
            <div className="search-box">
              <i className={`fas ${searchTerm !== debouncedSearchTerm ? 'fa-spinner fa-spin' : 'fa-search'} search-icon`}></i>
              <input
                type="text"
                placeholder="Search by title, content, or author..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
                autoComplete="off"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setDebouncedSearchTerm('');
                  }}
                  className="clear-search"
                  title="Clear search"
                >
                  <i className="fas fa-times"></i>
                </button>
              )}
            </div>
            
            <div className="filter-controls">
              <div className="filter-group">
                <label htmlFor="priority-filter">Filter by Priority:</label>
                <select
                  id="priority-filter"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  className="filter-select"
                >
                  <option value="all">All Priorities</option>
                  <option value="high">High Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="low">Low Priority</option>
                </select>
              </div>
              
              <div className="filter-group">
                <label htmlFor="sort-select">Sort by:</label>
                <select
                  id="sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="filter-select"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="priority">Priority</option>
                  <option value="alphabetical">A-Z</option>
                </select>
              </div>
            </div>
          </div>
          
          {/* Results count */}
          <div className="results-info">
            <span>
              Showing {sortedAnnouncements.length} of {announcements.length} announcement{announcements.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>
      )}

      {/* Announcements List */}
      <div className="announcement-list">
        {sortedAnnouncements.length > 0 ? (
          sortedAnnouncements.map((announcement) => (
            <AnnouncementCard 
              key={announcement.id} 
              announcement={announcement}
            />
          ))
        ) : (
          <div className="no-results">
            <div className="no-results-icon">
              <i className="fas fa-search"></i>
            </div>
            <h3>No Matching Announcements</h3>
            <p>Try adjusting your search or filter criteria.</p>
            <button 
              onClick={() => {
                setSearchTerm('');
                setDebouncedSearchTerm('');
                setFilter('all');
                setSortBy('newest');
              }}
              className="btn btn-outline"
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* Load more button (for pagination if needed) */}
      {sortedAnnouncements.length >= 10 && (
        <div className="load-more-container">
          <button className="btn btn-secondary load-more-btn">
            <i className="fas fa-chevron-down"></i>
            Load More Announcements
          </button>
        </div>
      )}
    </div>
  );
};

export default AnnouncementList;
