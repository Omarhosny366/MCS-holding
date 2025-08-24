import React, { useState, useEffect } from 'react';
import { formatTimeAgo } from '../../utils/dateUtils';
import './AnnouncementCard.css';

const AnnouncementCard = ({ announcement, onRead, showActions = false, onEdit, onDelete }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  const [isRead, setIsRead] = useState(() => {
    const saved = localStorage.getItem(`announcement_read_${announcement._id}`);
    return saved ? JSON.parse(saved) : (announcement.isRead || false);
  });
  const [currentTime, setCurrentTime] = useState(new Date());

  // Sync edit fields when entering edit mode or when announcement changes
  useEffect(() => {
    setEditTitle(announcement.title || '');
    setEditContent(announcement.content || '');
  }, [announcement.title, announcement.content, isEditing]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    localStorage.setItem(`announcement_read_${announcement._id}`, JSON.stringify(isRead));
  }, [isRead, announcement._id]);

  const getPriorityConfig = (priority) => {
    const configs = {
      high: { className: 'priority-high', icon: 'fas fa-exclamation-triangle', label: 'High Priority' },
      medium: { className: 'priority-medium', icon: 'fas fa-info-circle', label: 'Medium Priority' },
      low: { className: 'priority-low', icon: 'fas fa-check-circle', label: 'Low Priority' }
    };
    return configs[priority] || configs.medium;
  };

  const priorityConfig = getPriorityConfig(announcement.priority);

  const markAsRead = () => {
    if (!isRead) {
      setIsRead(true);
      if (onRead) {
        onRead(announcement._id); // use _id consistently
      }
    }
  };

  const handleExpandClick = (e) => {
    e.stopPropagation();
    setIsExpanded(!isExpanded);
    markAsRead();
  };

  const truncateContent = (content, maxLength = 150) => {
    if (content.length <= maxLength) return content;
    return content.substring(0, maxLength).trim() + '...';
  };

  const currentTitle = announcement.title || '';
  const currentContent = announcement.content || '';
  const shouldTruncate = currentContent.length > 150;
  const displayContent = isExpanded ? currentContent : truncateContent(currentContent);

  const handleSave = async () => {
    try {
      setIsEditing(false);
      // Call parent's onEdit with updated data
      if (onEdit) {
        await onEdit({ 
          ...announcement, 
          title: editTitle.trim(), 
          content: editContent.trim() 
        });
      }
    } catch (error) {
      console.error('Error saving announcement:', error);
      // Revert to editing mode on error
      setIsEditing(true);
    }
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditTitle(announcement.title || '');
    setEditContent(announcement.content || '');
  };

  return (
    <div 
      className={`announcement-card ${priorityConfig.className} ${!isRead ? 'unread' : ''}`}
      onClick={markAsRead}
    >
      {/* Priority Badge */}
      <div className="announcement-priority">
        <i className={priorityConfig.icon}></i>
        <span className="priority-label">{priorityConfig.label}</span>
      </div>

      {/* Card Header */}
      <div className="announcement-header">
        {isEditing ? (
          <div className="edit-title-section">
            <label className="edit-label">Title:</label>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="announcement-edit-input"
              placeholder="Enter announcement title..."
              autoFocus
            />
          </div>
        ) : (
          <h3 className="announcement-title">
            {currentTitle}
            {!isRead && <span className="unread-indicator"></span>}
          </h3>
        )}
        
        <div className="announcement-meta">
          <span className="announcement-date">
            <i className="fas fa-clock"></i>
            {formatTimeAgo(announcement.publishDate || announcement.createdAt, currentTime)}
          </span>
          
          {announcement.author && (
            <span className="announcement-author">
              <i className="fas fa-user"></i>
              {typeof announcement.author === 'object' ? announcement.author.name : announcement.author}
            </span>
          )}
        </div>
      </div>

      {/* Card Content */}
      <div className="announcement-content">
        {isEditing ? (
          <div className="edit-content-section">
            <label className="edit-label">Content:</label>
            <textarea
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              className="announcement-edit-textarea"
              rows={6}
              placeholder="Enter announcement content..."
            />
            <div className="edit-actions">
              <button 
                onClick={(e) => { e.stopPropagation(); handleSave(); }}
                className="btn btn-sm btn-success"
                title="Save changes"
              >
                <i className="fas fa-save"></i>
                Save
              </button>
              <button 
                onClick={(e) => { e.stopPropagation(); handleCancelEdit(); }}
                className="btn btn-sm btn-outline"
                title="Cancel editing"
              >
                <i className="fas fa-times"></i>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="announcement-text">{displayContent}</p>
            {shouldTruncate && (
              <button className="expand-button" onClick={handleExpandClick}>
                <i className={`fas ${isExpanded ? 'fa-chevron-up' : 'fa-chevron-down'}`}></i>
                {isExpanded ? 'Show Less' : 'Read More'}
              </button>
            )}
          </>
        )}
      </div>

      {/* Card Footer */}
      <div className="announcement-footer">
        <div className="announcement-actions">
          {announcement.viewCount && (
            <span className="view-count">
              <i className="fas fa-eye"></i>
              {announcement.viewCount} view{announcement.viewCount !== 1 ? 's' : ''}
            </span>
          )}

          {showActions && !isEditing && (
            <div className="admin-actions">
              <button 
                onClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
                className="action-btn edit-btn"
                title="Edit announcement"
              >
                <i className="fas fa-edit"></i>
              </button>
              
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete && onDelete(announcement._id);
                }}
                className="action-btn delete-btn"
                title="Delete announcement"
              >
                <i className="fas fa-trash"></i>
              </button>
            </div>
          )}
        </div>

        {announcement.isNew && (
          <div className="new-indicator">
            <span className="new-badge">NEW</span>
          </div>
        )}
      </div>

      <div className="card-hover-overlay"></div>
    </div>
  );
};

export default AnnouncementCard;
