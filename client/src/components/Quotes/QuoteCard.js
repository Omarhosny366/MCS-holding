import React, { useState, useEffect } from 'react';
import './QuoteCard.css';

const QuoteCard = ({ quote, onReaction, isActive = true, showActions = false, onEdit, onDelete }) => {
  const [hasReacted, setHasReacted] = useState(() => {
    // Persist reaction status in localStorage
    const saved = localStorage.getItem(`quote_reacted_${quote._id || quote.id}`);
    return saved ? JSON.parse(saved) : false;
  });
  
  const [reactionCount, setReactionCount] = useState(() => {
    // Persist reaction count in localStorage
    const saved = localStorage.getItem(`quote_count_${quote._id || quote.id}`);
    return saved ? JSON.parse(saved) : (quote.reactionCount || quote.reactions || 0);
  });
  
  const [currentReaction, setCurrentReaction] = useState(() => {
    // Persist current reaction in localStorage
    const saved = localStorage.getItem(`quote_reaction_${quote._id || quote.id}`);
    return saved ? JSON.parse(saved) : null;
  });

  // Save states to localStorage when they change
  useEffect(() => {
    localStorage.setItem(`quote_reacted_${quote._id || quote.id}`, JSON.stringify(hasReacted));
  }, [hasReacted, quote._id, quote.id]);

  useEffect(() => {
    localStorage.setItem(`quote_count_${quote._id || quote.id}`, JSON.stringify(reactionCount));
  }, [reactionCount, quote._id, quote.id]);

  useEffect(() => {
    if (currentReaction !== null) {
      localStorage.setItem(`quote_reaction_${quote._id || quote.id}`, JSON.stringify(currentReaction));
    }
  }, [currentReaction, quote._id, quote.id]);

  const handleReaction = async (reactionType) => {
    const wasReacted = hasReacted;
    const oldReaction = currentReaction;
    const oldCount = reactionCount;
    
    // Optimistically update UI
    if (hasReacted && currentReaction === reactionType) {
      // Un-react
      setHasReacted(false);
      setCurrentReaction(null);
      setReactionCount(prev => Math.max(0, prev - 1));
    } else {
      // React or change reaction
      if (!hasReacted) {
        setReactionCount(prev => prev + 1);
      }
      setHasReacted(true);
      setCurrentReaction(reactionType);
    }
    
    // Call API to persist the reaction
    try {
      const token = localStorage.getItem('adminToken') || localStorage.getItem('token');
      if (token) {
        const response = await fetch(`/api/quotes/${quote._id || quote.id}/reactions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ type: reactionType })
        });

        if (response.ok) {
          const result = await response.json();
          // Update with actual count from server
          if (result.data?.totalReactions !== undefined) {
            setReactionCount(result.data.totalReactions);
          }
        } else {
          // Revert optimistic update on error
          setHasReacted(wasReacted);
          setCurrentReaction(oldReaction);
          setReactionCount(oldCount);
          console.error('Failed to save reaction');
        }
      }
    } catch (error) {
      // Revert optimistic update on error
      setHasReacted(wasReacted);
      setCurrentReaction(oldReaction);
      setReactionCount(oldCount);
      console.error('Error saving reaction:', error);
    }
    
    // Still call the callback if provided
    if (onReaction) {
      onReaction(quote._id || quote.id, reactionType);
    }
  };

  const reactionButtons = [
    { type: 'heart', icon: 'fas fa-heart', label: 'Love it' },
    { type: 'like', icon: 'fas fa-thumbs-up', label: 'Like it' },
    { type: 'star', icon: 'fas fa-star', label: 'Favorite' },
    { type: 'clap', icon: 'fas fa-hands', label: 'Applaud' }
  ];

  return (
    <div className={`quote-card ${isActive ? 'active' : ''} ${hasReacted ? 'reacted' : ''}`}>
      {/* Quote Content */}
      <div className="quote-content">
        <div className="quote-icon">
          <i className="fas fa-quote-left"></i>
        </div>
        
        <blockquote className="quote-text">
          {quote.text}
        </blockquote>
        
        <div className="quote-attribution">
          {quote.author && (
            <cite className="quote-author">
              <i className="fas fa-user"></i>
              — {typeof quote.author === 'object' ? quote.author.name : quote.author}
            </cite>
          )}
        </div>
      </div>

      {/* Quote Footer */}
      <div className="quote-footer">
        {/* Reaction Buttons */}
        <div className="quote-reactions">
          <div className="reaction-buttons">
            {reactionButtons.map((reaction) => (
              <button
                key={reaction.type}
                className={`reaction-btn ${currentReaction === reaction.type ? 'active' : ''}`}
                onClick={() => handleReaction(reaction.type)}
                title={reaction.label}
                aria-label={reaction.label}
              >
                <i className={reaction.icon}></i>
              </button>
            ))}
          </div>
          
          {reactionCount > 0 && (
            <div className="reaction-count">
              <i className="fas fa-heart"></i>
              <span>{reactionCount}</span>
            </div>
          )}
        </div>

        {/* Admin Actions */}
        {showActions && (
          <div className="quote-admin-actions">
            <button 
              onClick={() => onEdit && onEdit(quote)}
              className="admin-action-btn edit-btn"
              title="Edit quote"
            >
              <i className="fas fa-edit"></i>
            </button>
            
            <button 
              onClick={() => onDelete && onDelete(quote.id)}
              className="admin-action-btn delete-btn"
              title="Delete quote"
            >
              <i className="fas fa-trash"></i>
            </button>
          </div>
        )}
      </div>

      {/* Background Decoration */}
      <div className="quote-decoration">
        <div className="decoration-element element-1"></div>
        <div className="decoration-element element-2"></div>
        <div className="decoration-element element-3"></div>
      </div>
    </div>
  );
};

export default QuoteCard;
