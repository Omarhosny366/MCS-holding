# MCS Holdings Company Portal

A comprehensive MERN stack company portal with WiFi auto-connect functionality, featuring announcements, photo slideshow, motivational quotes, employee benefits, and meeting room booking system.

## Features

### For Users (Auto-connected via WiFi)
- **Announcements**: View company announcements with push notifications
- **Photo Slideshow**: Rotating company photos and updates
- **Motivational Quotes**: Daily quotes with reaction system
- **Benefits Portal**: Browse and apply for company benefits
- **Meeting Room Booking**: Reserve meeting rooms with calendar integration
- **Outlook Integration**: Automatic calendar invites and email reminders

### For Admins
- **Content Management**: Full CRUD operations for all content
- **Push Notifications**: Send instant notifications to all users
- **Analytics**: View user engagement and booking statistics
- **Room Management**: Add/remove meeting rooms and time slots
- **Application Management**: Review benefit applications

## Technology Stack

- **Frontend**: React.js with React Router
- **Backend**: Node.js with Express.js
- **Database**: MongoDB with Mongoose
- **Authentication**: JWT tokens
- **Email**: Outlook/Exchange integration
- **Notifications**: Web Push API
- **File Upload**: Multer for image handling

## Project Structure

```
MCS-holding/
├── server.js                 # Main server entry point
├── package.json              # Backend dependencies
├── config/                   # Configuration files
├── models/                   # MongoDB schemas
├── controllers/              # Route handlers
├── routes/                   # API routes
├── middleware/               # Express middleware
├── services/                 # Business logic services
├── utils/                    # Helper utilities
├── uploads/                  # File upload directory
└── client/                   # React frontend
    ├── public/               # Static files
    ├── src/
    │   ├── components/       # Reusable components
    │   ├── pages/            # Page components
    │   ├── services/         # API services
    │   ├── contexts/         # React contexts
    │   └── utils/            # Frontend utilities
    └── package.json          # Frontend dependencies
```

## Installation & Setup

1. Clone the repository
2. Install backend dependencies: `npm install`
3. Install frontend dependencies: `cd client && npm install`
4. Copy `.env.example` to `.env` and configure environment variables
5. Start MongoDB service
6. Run development server: `npm run dev`

## Environment Variables

- MongoDB connection string
- JWT secret key
- Email/Outlook configuration
- Push notification keys
- File upload settings
- Network configuration

## WiFi Auto-Connect Setup

Configure your company router to redirect users to the portal automatically when connecting to the company WiFi network.

## License

Private - MCS Holdings Internal Use Only
