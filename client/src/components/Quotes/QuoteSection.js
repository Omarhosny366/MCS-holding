import React, { useState, useEffect } from 'react';
import QuoteCard from './QuoteCard';
import Modal from '../Common/Modal';
import { useNotify } from '../../hooks/useNotify';
import quoteService from '../../services/quoteService';
import './QuoteSection.css';

const QuoteSection = ({ quotes = [], showAll = false, onQuoteAdded }) => {
  const [currentQuote, setCurrentQuote] = useState(null);
  const [displayedQuotes, setDisplayedQuotes] = useState([]);
  const [isRotating, setIsRotating] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newQuote, setNewQuote] = useState({ text: '', author: '', category: 'motivational' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState(null); // 'success', 'error', 'submitting'
  const { notify } = useNotify();

  useEffect(() => {
    if (quotes.length === 0) return;

    if (showAll) {
      setDisplayedQuotes(quotes);
    } else {
      // Show one quote at a time, rotating through them
      setCurrentQuote(quotes[0]);
      setDisplayedQuotes([quotes[0]]);

      if (quotes.length > 1 && isRotating) {
        const interval = setInterval(() => {
                  setCurrentQuote(prevQuote => {
          if (!prevQuote) return quotes[0];
          const currentIndex = quotes.findIndex(q => q.id === prevQuote.id);
          const nextIndex = (currentIndex + 1) % quotes.length;
          const nextQuote = quotes[nextIndex];
          setDisplayedQuotes([nextQuote]);
          return nextQuote;
        });
        }, 10000); // Change quote every 10 seconds

        return () => clearInterval(interval);
      }
    }
  }, [quotes, showAll, isRotating]);

  const handleQuoteReaction = (quoteId, reactionType) => {
    // This would typically make an API call to record the reaction
    console.log(`User reacted to quote ${quoteId} with ${reactionType}`);
    
    // Update local state - this would typically make an API call
    // In a real implementation, we'd update the quotes array and call a prop function
    // const updatedQuotes = quotes.map(quote => {
    //   if (quote.id === quoteId) {
    //     return { ...quote, reactions: quote.reactions + 1 };
    //   }
    //   return quote;
    // });
    // onQuoteUpdate(updatedQuotes);
  };

  const toggleRotation = () => {
    setIsRotating(!isRotating);
  };

  const goToNextQuote = () => {
    if (quotes.length <= 1 || !currentQuote) return;
    
    const currentIndex = quotes.findIndex(q => q.id === currentQuote.id);
    const nextIndex = (currentIndex + 1) % quotes.length;
    const nextQuote = quotes[nextIndex];
    setCurrentQuote(nextQuote);
    setDisplayedQuotes([nextQuote]);
  };

  const goToPrevQuote = () => {
    if (quotes.length <= 1 || !currentQuote) return;
    
    const currentIndex = quotes.findIndex(q => q.id === currentQuote.id);
    const prevIndex = currentIndex === 0 ? quotes.length - 1 : currentIndex - 1;
    const prevQuote = quotes[prevIndex];
    setCurrentQuote(prevQuote);
    setDisplayedQuotes([prevQuote]);
  };

  const handleAddQuote = () => {
    console.log('🔘 Add Quote button clicked');
    // Check if user is authenticated
    const token = localStorage.getItem('token') || localStorage.getItem('adminToken');
    if (!token) {
      console.log('❌ No token found');
      notify.error('Please log in to add a quote', 'Authentication Required');
      return;
    }
    
    console.log('✅ Token found, opening modal');
    setShowAddModal(true);
  };

  const handleQuoteSubmit = async (e) => {
    e.preventDefault();
    console.log('📤 Quote submission started');
    
    // Validation
    if (!newQuote.text.trim()) {
      setSubmitStatus('error');
      notify.error('Please enter the quote text', 'Required Field');
      setTimeout(() => setSubmitStatus(null), 3000);
      return;
    }

    if (newQuote.text.trim().length < 10) {
      setSubmitStatus('error');
      notify.error('Quote must be at least 10 characters long', 'Too Short');
      setTimeout(() => setSubmitStatus(null), 3000);
      return;
    }

    if (newQuote.text.trim().length > 500) {
      setSubmitStatus('error');
      notify.error('Quote must be less than 500 characters', 'Too Long');
      setTimeout(() => setSubmitStatus(null), 3000);
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus('submitting');
    notify.info('Processing your quote...', 'Submitting');
    
    try {
      const quoteData = {
        text: newQuote.text.trim(),
        author: newQuote.author.trim() || 'Anonymous',
        category: newQuote.category || 'motivational',
        status: 'active'
      };

      console.log('📦 Sending quote data:', quoteData);
      const response = await quoteService.createQuote(quoteData);
      console.log('📥 Quote service response:', response);
      
      if (response.success) {
        setSubmitStatus('success');
        notify.success('🎉 Your inspirational quote has been added successfully and will be shared with the team!', 'Quote Added Successfully');
        
        // Reset form after a short delay
        setTimeout(() => {
          setNewQuote({ text: '', author: '', category: 'motivational' });
          setShowAddModal(false);
          setSubmitStatus(null);
        }, 1500);
        
        // Call callback to refresh quotes
        if (onQuoteAdded) {
          onQuoteAdded();
        }
      } else {
        setSubmitStatus('error');
        console.error('❌ Quote creation failed:', response);
        notify.error('Unable to add your quote at this time. Please check your connection and try again.', 'Submission Failed');
        setTimeout(() => setSubmitStatus(null), 3000);
      }
    } catch (error) {
      setSubmitStatus('error');
      console.error('❌ Error adding quote:', error);
      
      // More specific error handling
      if (error.message.includes('Authentication')) {
        notify.error('Please log in again to add a quote', 'Authentication Required');
      } else if (error.message.includes('Network')) {
        notify.error('Network connection issue. Please check your internet and try again.', 'Connection Error');
      } else {
        notify.error('Something went wrong while adding your quote. Please try again in a moment.', 'Unexpected Error');
      }
      setTimeout(() => setSubmitStatus(null), 3000);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCloseModal = () => {
    if (!isSubmitting) {
      setShowAddModal(false);
      setNewQuote({ text: '', author: '', category: 'motivational' });
      setSubmitStatus(null);
    }
  };

  if (quotes.length === 0) {
    return (
      <div className="quote-section empty">
        <div className="quote-empty-state">
          <div className="quote-empty-icon">
            <i className="fas fa-quote-left"></i>
          </div>
          <h3>No Motivational Quotes Available</h3>
          <p>Check back later for inspiring words and daily motivation!</p>
        </div>
      </div>
    );
  }

  return (
    <div className="quote-section">
      <div className="quote-section-header">
        <h2 className="quote-section-title">
          <i className="fas fa-lightbulb"></i>
          Daily Inspiration
        </h2>
        <p className="quote-section-subtitle">
          {showAll ? 'All motivational quotes' : 'Quote of the moment'}
        </p>
      </div>

      <div className={`quote-display ${showAll ? 'quote-grid' : 'quote-single'}`}>
        {displayedQuotes.map((quote, index) => (
          <QuoteCard
            key={`${quote.id || `quote-${index}`}-${currentQuote?.id || 'default'}`}
            quote={quote}
            onReaction={handleQuoteReaction}
            isActive={!showAll || quote.id === currentQuote?.id}
          />
        ))}
      </div>

      <div className="quote-actions-bottom">
        <button 
          onClick={handleAddQuote}
          className="add-quote-btn-small"
          title="Add a new inspirational quote"
        >
          <i className="fas fa-plus"></i>
          Add Quote
        </button>
      </div>

      {!showAll && quotes.length > 1 && (
        <div className="quote-bottom-controls">
          <div className="quote-controls">
            <button 
              onClick={goToPrevQuote}
              className="quote-nav-btn"
              aria-label="Previous quote"
            >
              <i className="fas fa-chevron-left"></i>
            </button>
            
            <button 
              onClick={toggleRotation}
              className={`rotation-toggle ${isRotating ? 'active' : ''}`}
              title={isRotating ? 'Pause rotation' : 'Start rotation'}
            >
              <i className={`fas ${isRotating ? 'fa-pause' : 'fa-play'}`}></i>
            </button>
            
            <button 
              onClick={goToNextQuote}
              className="quote-nav-btn"
              aria-label="Next quote"
            >
              <i className="fas fa-chevron-right"></i>
            </button>
            
            <div className="quote-counter">
              {currentQuote ? quotes.findIndex(q => q.id === currentQuote.id) + 1 : 1} / {quotes.length}
            </div>
          </div>
          
          <div className="quote-indicators">
            {quotes.map((quote, index) => (
              <button
                key={quote.id || index}
                className={`quote-indicator ${currentQuote?.id === quote.id ? 'active' : ''}`}
                onClick={() => {
                  setCurrentQuote(quote);
                  setDisplayedQuotes([quote]);
                }}
                aria-label={`Go to quote ${index + 1}`}
              />
            ))}
          </div>
        </div>
      )}

      {showAll && quotes.length > 6 && (
        <div className="quote-load-more">
          <button className="btn btn-outline">
            Load More Quotes
          </button>
        </div>
      )}

      {/* Add Quote Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={handleCloseModal}
        title="✨ Add Inspirational Quote"
        size="medium"
        closeOnBackdrop={false}
      >
        <form onSubmit={handleQuoteSubmit} className="add-quote-form">
          <div className="form-group">
            <label htmlFor="quoteText">Quote Text *</label>
            <textarea
              id="quoteText"
              value={newQuote.text}
              onChange={(e) => setNewQuote(prev => ({ ...prev, text: e.target.value }))}
              placeholder="Enter your inspirational quote..."
              rows="4"
              maxLength="500"
              className="form-textarea"
              required
              disabled={isSubmitting}
            />
            <div className="character-count">
              {newQuote.text.length}/500 characters
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="quoteAuthor">Author</label>
            <input
              type="text"
              id="quoteAuthor"
              value={newQuote.author}
              onChange={(e) => setNewQuote(prev => ({ ...prev, author: e.target.value }))}
              placeholder="Author name (or leave empty for Anonymous)"
              maxLength="100"
              className="form-input"
              disabled={isSubmitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="quoteCategory">Category</label>
            <select
              id="quoteCategory"
              value={newQuote.category}
              onChange={(e) => setNewQuote(prev => ({ ...prev, category: e.target.value }))}
              className="form-select"
              disabled={isSubmitting}
            >
              <option value="motivational">Motivational</option>
              <option value="success">Success</option>
              <option value="leadership">Leadership</option>
              <option value="teamwork">Teamwork</option>
              <option value="innovation">Innovation</option>
              <option value="inspiration">Inspiration</option>
              <option value="productivity">Productivity</option>
            </select>
          </div>

          {submitStatus && (
            <div className={`submission-status status-${submitStatus}`}>
              {submitStatus === 'submitting' && (
                <>
                  <i className="fas fa-spinner fa-spin"></i>
                  <span>Submitting your quote...</span>
                </>
              )}
              {submitStatus === 'success' && (
                <>
                  <i className="fas fa-check-circle"></i>
                  <span>Quote added successfully!</span>
                </>
              )}
              {submitStatus === 'error' && (
                <>
                  <i className="fas fa-exclamation-circle"></i>
                  <span>Please check the form and try again</span>
                </>
              )}
            </div>
          )}

                      <div className="form-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isSubmitting || !newQuote.text.trim()}
              >
                {isSubmitting ? (
                  <>
                    <i className="fas fa-spinner fa-spin"></i>
                    Adding...
                  </>
                ) : (
                  'Add Quote'
                )}
              </button>
              <button
                type="button"
                onClick={handleCloseModal}
                className="btn btn-outline"
                disabled={isSubmitting}
              >
                Cancel
              </button>
            </div>
        </form>
      </Modal>
    </div>
  );
};

export default QuoteSection;
