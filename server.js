const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

// Import database connection
const connectDB = require('./config/database');

// Import routes
const authRoutes = require('./routes/auth');

// Import error handler
const errorHandler = require('./middleware/errorHandler');

// Initialize Express app
const app = express();

// Connect to MongoDB
connectDB();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdnjs.cloudflare.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdnjs.cloudflare.com"],
      scriptSrc: ["'self'", "https://cdnjs.cloudflare.com"],
      imgSrc: ["'self'", "data:", "https:", "blob:"],
      connectSrc: ["'self'", "ws:", "wss:"]
    }
  }
}));

// Compression middleware
app.use(compression());

// Rate limiting (DISABLED FOR DEVELOPMENT)
const limiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 10000, // Very high limit for development
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.'
  }
});
// app.use('/api/', limiter); // Commented out for development

// Auth rate limiting (DISABLED FOR DEVELOPMENT)
const authLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 10000, // Very high limit for development
  message: {
    success: false,
    message: 'Too many authentication requests, please try again later.'
  }
});
// app.use('/api/auth/', authLimiter); // Commented out for development

// CORS configuration
const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    const allowedOrigins = [
      'http://localhost:3000',
      'http://localhost:3001',
      'http://172.20.10.2:3000', // Network IP from terminal output
      process.env.FRONTEND_URL
    ].filter(Boolean);
    
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true, // Allow cookies to be sent
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
};

app.use(cors(corsOptions));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Cookie parsing middleware
app.use(cookieParser());

// Logging middleware (development)
if (process.env.NODE_ENV === 'development') {
  const morgan = require('morgan');
  app.use(morgan('dev'));
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'MCS Company Portal API is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/announcements', require('./routes/announcements'));
app.use('/api/quotes', require('./routes/quotes'));
app.use('/api/benefits', require('./routes/benefits'));
app.use('/api/feedback', require('./routes/feedback'));
app.use('/api/photos', require('./routes/photos'));
app.use('/api/s3-images', require('./routes/s3Images')); // New S3 image management routes
app.use('/api/booking-slots', require('./routes/bookingSlots'));
app.use('/api/simple-bookings', require('./routes/simpleBookings')); // NEW SIMPLE BOOKING SYSTEM
app.use('/api/flexible-availability', require('./routes/flexibleAvailability')); // NEW FLEXIBLE AVAILABILITY SYSTEM
app.use('/api/progressive-booking', require('./routes/progressiveBooking')); // PROGRESSIVE BOOKING SYSTEM
app.use('/api/bookings', require('./routes/bookings')); // Old booking system (legacy) - MORE SPECIFIC ROUTE FIRST
app.use('/api', require('./routes/newBookings')); // New meeting booking system (generic routes)
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/departments', require('./routes/departments'));
app.use('/api/admin', require('./routes/admin'));

// 404 handler for undefined routes
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`
  });
});

// Error handling middleware (must be last)
app.use(errorHandler);

// Handle unhandled promise rejections
process.on('unhandledRejection', (err, promise) => {
  console.error('Unhandled Promise Rejection:', err.message);
  // Close server & exit process
  server.close(() => {
    process.exit(1);
  });
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err.message);
  console.error(err.stack);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  
  // Stop booking slot scheduler
  const bookingSlotScheduler = require('./services/bookingSlotScheduler');
  bookingSlotScheduler.stop();
  
  server.close(() => {
    console.log('Process terminated');
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received. Shutting down gracefully...');
  
  // Stop booking slot scheduler  
  const bookingSlotScheduler = require('./services/bookingSlotScheduler');
  bookingSlotScheduler.stop();
  
  server.close(() => {
    console.log('Process terminated');
  });
});

// Start server
const PORT = process.env.PORT || 3001;

const server = app.listen(PORT, () => {
  console.log(`\n🚀 MCS Company Portal API Server`);
  console.log(`📍 Running in ${process.env.NODE_ENV || 'development'} mode`);
  console.log(`🌐 Server running on port ${PORT}`);
  console.log(`🔗 Health check: http://localhost:${PORT}/health`);
  console.log(`🔐 Auth API: http://localhost:${PORT}/api/auth`);
  console.log(`⏰ Started at: ${new Date().toLocaleString()}\n`);
  
  // Create default admin user
  const User = require('./models/User');
  User.createDefaultAdmin();
  
  // Initialize default departments
  const Department = require('./models/Department');
  Department.initializeDefaults();
  
  // Initialize booking slot scheduler
  const bookingSlotScheduler = require('./services/bookingSlotScheduler');
  bookingSlotScheduler.start();
});

module.exports = app;