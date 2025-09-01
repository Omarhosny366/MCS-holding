import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { NotificationProvider } from './contexts/NotificationContext';
import ErrorBoundary from './components/ErrorBoundary';
import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Benefits from './pages/Benefits';
import BenefitFeedback from './pages/BenefitFeedback';
import BookingCalendar from './pages/BookingCalendar';
import NewBookingCalendar from './pages/NewBookingCalendar';
import ProgressiveBooking from './pages/ProgressiveBooking';
import Notifications from './pages/Notifications';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';
import ManageAnnouncements from './pages/admin/ManageAnnouncements';
import ManagePhotos from './pages/admin/ManagePhotos';
import ManageQuotes from './pages/admin/ManageQuotes';
import ManageBenefits from './pages/admin/ManageBenefits';
import ManageBookings from './pages/admin/ManageBookings';
import ManageRooms from './pages/admin/ManageRooms';
import ManageDepartments from './pages/admin/ManageDepartments';
import ProtectedRoute from './components/ProtectedRoute';
import './App.css';

function App() {
  console.log('App component rendering...');

  return (
    <ErrorBoundary>
      <div className="App">
        <AuthProvider>
          <NotificationProvider>
            <Router>
              <Routes>
                {/* Public Auth Routes */}
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Signup />} />
                <Route path="/admin-login" element={<AdminLogin />} />
                
                {/* Public Feedback Route */}
                <Route path="/feedback/:token" element={<BenefitFeedback />} />

                {/* Protected User Routes */}
                <Route path="/" element={
                  <ProtectedRoute>
                    <Home />
                  </ProtectedRoute>
                } />
                <Route path="/benefits" element={
                  <ProtectedRoute>
                    <Benefits />
                  </ProtectedRoute>
                } />
                <Route path="/booking" element={
                  <ProtectedRoute>
                    <ProgressiveBooking />
                  </ProtectedRoute>
                } />
             
                <Route path="/notifications" element={
                  <ProtectedRoute>
                    <Notifications />
                  </ProtectedRoute>
                } />

                {/* Protected Admin Routes */}
                <Route path="/admin" element={
                  <ProtectedRoute adminOnly={true}>
                    <AdminDashboard />
                  </ProtectedRoute>
                } />
                <Route path="/admin/announcements" element={
                  <ProtectedRoute adminOnly={true}>
                    <ManageAnnouncements />
                  </ProtectedRoute>
                } />
                <Route path="/admin/photos" element={
                  <ProtectedRoute adminOnly={true}>
                    <ManagePhotos />
                  </ProtectedRoute>
                } />
                <Route path="/admin/quotes" element={
                  <ProtectedRoute adminOnly={true}>
                    <ManageQuotes />
                  </ProtectedRoute>
                } />
                <Route path="/admin/benefits" element={
                  <ProtectedRoute adminOnly={true}>
                    <ManageBenefits />
                  </ProtectedRoute>
                } />
                <Route path="/admin/bookings" element={
                  <ProtectedRoute adminOnly={true}>
                    <ManageBookings />
                  </ProtectedRoute>
                } />
                <Route path="/admin/rooms" element={
                  <ProtectedRoute adminOnly={true}>
                    <ManageRooms />
                  </ProtectedRoute>
                } />
                <Route path="/admin/departments" element={
                  <ProtectedRoute adminOnly={true}>
                    <ManageDepartments />
                  </ProtectedRoute>
                } />
              </Routes>
            </Router>
          </NotificationProvider>
        </AuthProvider>
      </div>
    </ErrorBoundary>
  );
}

export default App;
