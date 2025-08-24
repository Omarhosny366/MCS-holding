import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/Layout/Header';
import Footer from '../components/Layout/Footer';
import Loading from '../components/Common/Loading';
import { formatTimeAgo } from '../utils/dateUtils';
import './AdminDashboard.css';

const AdminDashboard = () => {
  const [dashboardStats, setDashboardStats] = useState(null);
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  // Fetch real dashboard data from backend
  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);

        // Get admin token from localStorage or context
        const token = localStorage.getItem('adminToken') || localStorage.getItem('token');
        
        if (!token) {
          throw new Error('No authentication token found');
        }

        const headers = {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        };

        // Fetch stats and activity with timeout to prevent long waits
        const fetchWithTimeout = (url, options, timeout = 5000) => {
          return Promise.race([
            fetch(url, options),
            new Promise((_, reject) => 
              setTimeout(() => reject(new Error('Request timeout')), timeout)
            )
          ]);
        };

        const [statsResponse, activityResponse] = await Promise.allSettled([
          fetchWithTimeout('/api/admin/dashboard/stats', { headers }, 3000),
          fetchWithTimeout('/api/admin/dashboard/activity', { headers }, 3000)
        ]);

        // Handle stats response
        if (statsResponse.status === 'fulfilled' && statsResponse.value.ok) {
          try {
            const statsData = await statsResponse.value.json();
            if (statsData.success) {
              setDashboardStats(statsData.data.stats);
            } else {
              console.warn('Stats API returned no data:', statsData.message);
            }
          } catch (error) {
            console.warn('Failed to parse stats data:', error);
          }
        } else {
          console.warn('Stats API failed or timed out:', statsResponse);
        }

        // Handle activity response  
        if (activityResponse.status === 'fulfilled' && activityResponse.value.ok) {
          try {
            const activityData = await activityResponse.value.json();
            if (activityData.success) {
              setRecentActivity(activityData.data.activities || []);
            } else {
              console.warn('Activity API returned no data:', activityData.message);
            }
          } catch (error) {
            console.warn('Failed to parse activity data:', error);
          }
        } else {
          console.warn('Activity API failed or timed out:', activityResponse);
        }

        // Always set fallback data if nothing was loaded
        if (!dashboardStats) {
          console.log('Setting fallback dashboard stats');
          setDashboardStats({
            announcements: { total: 0, published: 0, draft: 0, thisWeek: 0 },
            photos: { total: 0, active: 0, pending: 0, storage: '0 Bytes' },
            quotes: { total: 0, active: 0, reactions: 0, thisMonth: 0 },
            benefits: { total: 0, active: 0, applications: 0, pending: 0 },
            bookings: { today: 0, thisWeek: 0, thisMonth: 0, rooms: 0 },
            meetingRooms: { total: 0, active: 0, maintenance: 0, utilization: 0 }
          });
        }

      } catch (error) {
        console.error('Dashboard data fetch error:', error);
        
        // Fallback to empty stats
        setDashboardStats({
          announcements: { total: 0, published: 0, draft: 0, thisWeek: 0 },
          photos: { total: 0, active: 0, pending: 0, storage: '0 Bytes' },
          quotes: { total: 0, active: 0, reactions: 0, thisMonth: 0 },
          benefits: { total: 0, active: 0, applications: 0, pending: 0 },
          bookings: { today: 0, thisWeek: 0, thisMonth: 0, rooms: 0 },
          meetingRooms: { total: 0, active: 0, maintenance: 0, utilization: 0 }
        });
        setRecentActivity([]);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  // formatTimeAgo is now imported from utils

  const managementSections = [
    {
      id: 'announcements', title: 'Announcements',
      description: 'Create, edit, and manage company announcements with push notifications',
      icon: 'fas fa-bullhorn', path: '/admin/announcements', color: 'primary',
      stats: dashboardStats?.announcements
    },
    {
      id: 'photos', title: 'Photo Slideshow',
      description: 'Upload, organize, and manage photos for the homepage slideshow',
      icon: 'fas fa-images', path: '/admin/photos', color: 'secondary',
      stats: dashboardStats?.photos
    },
    {
      id: 'quotes', title: 'Motivational Quotes',
      description: 'Add, edit, and moderate motivational quotes and user reactions',
      icon: 'fas fa-quote-left', path: '/admin/quotes', color: 'accent',
      stats: dashboardStats?.quotes
    },
    {
      id: 'benefits', title: 'Employee Benefits',
      description: 'Manage benefits, view applications, and process requests',
      icon: 'fas fa-gift', path: '/admin/benefits', color: 'success',
      stats: dashboardStats?.benefits
    },
    {
      id: 'bookings', title: 'Meeting Bookings',
      description: 'View, manage, and moderate meeting room bookings',
      icon: 'fas fa-calendar-alt', path: '/admin/bookings', color: 'info',
      stats: dashboardStats?.bookings
    },
    {
      id: 'rooms', title: 'Meeting Rooms',
      description: 'Configure meeting rooms, amenities, and time slot availability',
      icon: 'fas fa-door-open', path: '/admin/rooms', color: 'warning',
      stats: dashboardStats?.meetingRooms
    },
    {
      id: 'departments', title: 'Department Management',
      description: 'Manage company departments and organizational structure',
      icon: 'fas fa-building', path: '/admin/departments', color: 'info',
      stats: dashboardStats?.departments
    }
  ];

  if (loading) {
    return (
      <div className="admin-dashboard">
        <Header />
        <Loading text="Loading admin dashboard..." />
        <Footer />
      </div>
    );
  }

  return (
    <div className="admin-dashboard">
      <Header />
      
      <main className="admin-main">
        <section className="admin-header">
          <div className="container">
            <div className="header-content">
              <div className="header-text">
                <h1 className="page-title">
                  <i className="fas fa-tachometer-alt"></i>
                  Admin Dashboard
                </h1>
                <p className="page-subtitle">
                  Manage all aspects of the MCS Holdings company portal
                </p>
              </div>
              <div className="header-actions">
                <div className="admin-stats-summary">
                  <div className="stat-item">
                    <span className="stat-number">{dashboardStats.bookings.today}</span>
                    <span className="stat-label">Today's Bookings</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-number">{dashboardStats.benefits.applications}</span>
                    <span className="stat-label">Benefit Applications</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-number">{dashboardStats.announcements.published}</span>
                    <span className="stat-label">Active Announcements</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="management-sections">
          <div className="container">
            <h2 className="section-title">Management Sections</h2>
            
            <div className="sections-grid">
              {managementSections.map((section) => (
                <Link key={section.id} to={section.path} className={`management-card ${section.color}`}>
                  <div className="card-header">
                    <div className="card-icon">
                      <i className={section.icon}></i>
                    </div>
                    <h3 className="card-title">{section.title}</h3>
                  </div>
                  
                  <p className="card-description">{section.description}</p>
                  
                  <div className="card-stats">
                    {section.id === 'announcements' && (
                      <>
                        <div className="stat">
                          <span className="stat-value">{section.stats.total}</span>
                          <span className="stat-name">Total</span>
                        </div>
                        <div className="stat">
                          <span className="stat-value">{section.stats.published}</span>
                          <span className="stat-name">Published</span>
                        </div>
                      </>
                    )}
                    
                    {section.id === 'benefits' && (
                      <>
                        <div className="stat">
                          <span className="stat-value">{section.stats.applications}</span>
                          <span className="stat-name">Applications</span>
                        </div>
                        <div className="stat">
                          <span className="stat-value">{section.stats.pending}</span>
                          <span className="stat-name">Pending</span>
                        </div>
                      </>
                    )}
                    
                    {section.id === 'bookings' && (
                      <>
                        <div className="stat">
                          <span className="stat-value">{section.stats.thisWeek}</span>
                          <span className="stat-name">This Week</span>
                        </div>
                        <div className="stat">
                          <span className="stat-value">{section.stats.rooms}</span>
                          <span className="stat-name">Rooms</span>
                        </div>
                      </>
                    )}

                    {(section.id === 'photos' || section.id === 'quotes' || section.id === 'rooms') && (
                      <>
                        <div className="stat">
                          <span className="stat-value">{section.stats.total}</span>
                          <span className="stat-name">Total</span>
                        </div>
                        <div className="stat">
                          <span className="stat-value">{section.stats.active}</span>
                          <span className="stat-name">Active</span>
                        </div>
                      </>
                    )}
                  </div>
                  
                  <div className="card-action">
                    <span>Manage</span>
                    <i className="fas fa-arrow-right"></i>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="recent-activity">
          <div className="container">
            <h2 className="section-title">Recent Activity</h2>
            
            <div className="activity-list">
              {recentActivity.map((activity) => (
                <div key={activity.id} className={`activity-item ${activity.color}`}>
                  <div className="activity-icon">
                    <i className={activity.icon}></i>
                  </div>
                  
                  <div className="activity-content">
                    <div className="activity-header">
                      <h4 className="activity-action">{activity.action}</h4>
                      <span className="activity-time">{formatTimeAgo(activity.timestamp)}</span>
                    </div>
                    <p className="activity-details">{activity.details}</p>
                    <span className="activity-user">by {activity.user}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default AdminDashboard;
