import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/Layout/Header';
import Footer from '../components/Layout/Footer';
import PhotoSlideshow from '../components/PhotoSlideshow/PhotoSlideshow';
import AnnouncementList from '../components/Announcements/AnnouncementList';
import QuoteSection from '../components/Quotes/QuoteSection';
import { useNotify } from '../hooks/useNotify';
import { fetchWithCache, debounce } from '../utils/performanceOptimizations';
import { fetchWithTimeout } from '../utils/apiTimeout';
import { usePerformanceMonitor, useMemoryMonitor } from '../hooks/usePerformanceMonitor';
import quoteService from '../services/quoteService';
import './Home.css';

const Home = () => {
  const [announcements, setAnnouncements] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const { notify } = useNotify();
  
  // Performance monitoring
  usePerformanceMonitor('Home');
  useMemoryMonitor(30000); // Check memory every 30 seconds

  useEffect(() => {
    // Load initial data
    loadHomeData();
    
    // Welcome notification for first-time visitors
    const hasVisited = localStorage.getItem('hasVisitedHome');
    if (!hasVisited) {
      setTimeout(() => {
        notify.info('Welcome to the MCS Holdings portal! Explore benefits, book rooms, and stay updated with announcements.', 'Welcome!');
        localStorage.setItem('hasVisitedHome', 'true');
      }, 2000);
    }
    
    // Set up real-time updates for announcements
    // This will be implemented with socket.io later
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadHomeData = async () => {
    try {
      setLoading(true);
      
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      
      // Load announcements, photos, and quotes with caching
      const [announcementsResult, photosResult, quotesResult] = await Promise.allSettled([
        fetchWithTimeout(`${apiUrl}/announcements?limit=5`, {}, 3000).then(response => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.json();
        }).catch(err => {
          console.warn('Announcements API failed or timed out:', err);
          return null;
        }),
        Promise.race([
          fetch(`${apiUrl}/s3-images?category=slideshow`),
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Photos API timeout')), 3000)
          )
        ]).then(response => {
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          return response.json();
        }).catch(err => {
          console.warn('Photos API failed or timed out:', err);
          return null;
        }),
        // Load quotes
        quoteService.getQuotes({ limit: 5, sortBy: 'recent' }).then(response => {
          return response;
        }).catch(err => {
          console.warn('Quotes API failed or timed out:', err);
          return null;
        })
      ]);
      
      // Process announcements
      if (announcementsResult.status === 'fulfilled' && announcementsResult.value) {
        try {
          const announcementsData = announcementsResult.value;

          setAnnouncements(announcementsData.data?.announcements || []);
        } catch (error) {
          console.error('Error parsing announcements:', error);
          setAnnouncements([]);
        }
      } else {
        console.warn('Announcements API failed or timed out:', announcementsResult);
        setAnnouncements([]);
      }
      
      // Process photos
      if (photosResult.status === 'fulfilled' && photosResult.value) {
        try {
          const photosData = photosResult.value;

          
          const slideshowPhotos = photosData.data?.photos?.map(photo => ({
            id: photo._id,
            src: photo.imageUrl,
            alt: photo.title || photo.metadata?.altText || 'Company Photo',
            caption: photo.description || photo.title
          })) || [];

          setPhotos(slideshowPhotos);
        } catch (error) {
          console.error('Error parsing photos:', error);
          setPhotos([]);
        }
      } else {
        console.warn('Photos API failed or returned no data:', photosResult);
        // Just set empty array - don't try fallback images that cause ObjectId errors
        setPhotos([]);
      }
      
      // Process quotes
      if (quotesResult.status === 'fulfilled' && quotesResult.value) {
        try {
          const quotesData = quotesResult.value;
          const processedQuotes = quotesData.data?.quotes?.map((quote, index) => ({
            id: quote._id || quote.id || `temp-${index}`,
            text: quote.text || quote.content || 'No content available',
            author: quote.author || quote.creator?.[0]?.name || 'Anonymous',
            category: quote.category || 'motivational',
            reactions: quote.reactions || [],
            reactionCount: quote.reactionCount || 0,
            createdAt: quote.createdAt
          })).filter(quote => quote.text !== 'No content available') || [];
          
          setQuotes(processedQuotes);
        } catch (error) {
          console.error('Error parsing quotes:', error);
          setQuotes([]);
        }
      } else {
        console.warn('Quotes API failed or returned no data:', quotesResult);
        setQuotes([]);
      }
      
      setLoading(false);
    } catch (error) {
      console.error('Error loading home data:', error);
      notify.warning('Some content may not be up to date. Please refresh the page.', 'Loading Error');
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading portal...</p>
      </div>
    );
  }

  return (
    <div className="home-page">
      <Header />
      
      <main className="home-main">
        {/* Hero Section with Photo Slideshow */}
        <section className="hero-section">
          <div className="hero-content">
            <div className="hero-text">
              <h1 className="hero-title">Welcome to MCS Holdings</h1>
              <p className="hero-subtitle">Your gateway to company resources, updates, and collaboration</p>
            </div>
            <div className="hero-slideshow">
              <PhotoSlideshow photos={photos} autoplay={true} interval={5000} height="400px" aspectRatio="landscape" />
            </div>
          </div>
        </section>

        {/* Quick Actions */}
        <section className="quick-actions">
          <div className="container">
            <div className="action-grid">
              <div className="action-card">
                <div className="action-icon">
                  <i className="fas fa-gift"></i>
                </div>
                <h3>Employee Benefits</h3>
                <p>Explore and apply for company benefits</p>
                <Link to="/benefits" className="btn btn-primary">
                  View Benefits
                </Link>
              </div>
              
              <div className="action-card">
                <div className="action-icon">
                  <i className="fas fa-calendar-alt"></i>
                </div>
                <h3>Book Meeting Room</h3>
                <p>Reserve meeting rooms and schedule events</p>
                <Link to="/booking" className="btn btn-secondary">
                  Book Now
                </Link>
              </div>
              
              <div className="action-card">
                <div className="action-icon">
                  <i className="fas fa-bullhorn"></i>
                </div>
                <h3>Latest News</h3>
                <p>Stay updated with company announcements</p>
                <button className="btn btn-outline" onClick={() => {
                  document.getElementById('announcements').scrollIntoView({ behavior: 'smooth' });
                }}>
                  Read More
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Announcements Section */}
        <section id="announcements" className="announcements-section">
          <div className="container">
            <div className="section-header">
              <h2 className="section-title">Latest Announcements</h2>
              <p className="section-subtitle">Stay informed with the latest company updates</p>
            </div>
            <AnnouncementList announcements={announcements} />
          </div>
        </section>

        {/* Motivational Quote Section */}
        <section className="quote-section-wrapper">
          <div className="container">
            <QuoteSection quotes={quotes} onQuoteAdded={loadHomeData} />
          </div>
        </section>

        {/* WiFi Welcome Message */}
        <section className="wifi-welcome">
          <div className="container">
            <div className="wifi-card">
              <div className="wifi-icon">
                <i className="fas fa-wifi"></i>
              </div>
              <div className="wifi-content">
                <h3>Connected to MCS Holdings Network</h3>
                <p>You're automatically connected to our company portal. Enjoy seamless access to all resources!</p>
              </div>
            </div>
          </div>
        </section>
      </main>
      
      <Footer />
    </div>
  );
};

export default Home;
