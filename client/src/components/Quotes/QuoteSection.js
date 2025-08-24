import React, { useState, useEffect } from 'react';
import QuoteCard from './QuoteCard';
import './QuoteSection.css';

const QuoteSection = ({ quotes = [], showAll = false }) => {
  const [currentQuote, setCurrentQuote] = useState(null);
  const [displayedQuotes, setDisplayedQuotes] = useState([]);
  const [isRotating, setIsRotating] = useState(true);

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
    if (quotes.length <= 1) return;
    
    const currentIndex = quotes.findIndex(q => q.id === currentQuote.id);
    const nextIndex = (currentIndex + 1) % quotes.length;
    const nextQuote = quotes[nextIndex];
    setCurrentQuote(nextQuote);
    setDisplayedQuotes([nextQuote]);
  };

  const goToPrevQuote = () => {
    if (quotes.length <= 1) return;
    
    const currentIndex = quotes.findIndex(q => q.id === currentQuote.id);
    const prevIndex = currentIndex === 0 ? quotes.length - 1 : currentIndex - 1;
    const prevQuote = quotes[prevIndex];
    setCurrentQuote(prevQuote);
    setDisplayedQuotes([prevQuote]);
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
        
        {!showAll && quotes.length > 1 && (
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
              {quotes.findIndex(q => q.id === currentQuote.id) + 1} / {quotes.length}
            </div>
          </div>
        )}
      </div>

      <div className={`quote-display ${showAll ? 'quote-grid' : 'quote-single'}`}>
        {displayedQuotes.map((quote) => (
          <QuoteCard
            key={quote.id}
            quote={quote}
            onReaction={handleQuoteReaction}
            isActive={!showAll || quote.id === currentQuote?.id}
          />
        ))}
      </div>

      {!showAll && quotes.length > 1 && (
        <div className="quote-indicators">
          {quotes.map((quote, index) => (
            <button
              key={quote.id}
              className={`quote-indicator ${currentQuote?.id === quote.id ? 'active' : ''}`}
              onClick={() => {
                setCurrentQuote(quote);
                setDisplayedQuotes([quote]);
              }}
              aria-label={`Go to quote ${index + 1}`}
            />
          ))}
        </div>
      )}

      {showAll && quotes.length > 6 && (
        <div className="quote-load-more">
          <button className="btn btn-outline">
            Load More Quotes
          </button>
        </div>
      )}
    </div>
  );
};

export default QuoteSection;
