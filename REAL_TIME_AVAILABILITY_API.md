# Real-Time Room Availability API

## Overview

The real-time availability system prevents race conditions in room booking by implementing a **lock-based mechanism** with time-based availability flags. This ensures that when a user sees a room as available and attempts to book it, no other user can book the same room simultaneously.

## Key Features

- ✅ **Real-time availability checking** with immediate updates
- 🔐 **Lock-based conflict prevention** (5-minute automatic expiry)
- 📅 **Time-based availability arrays** for each room
- ⚡ **Instant availability updates** when bookings are made
- 🔄 **Automatic lock cleanup** to prevent deadlocks

## API Endpoints

### 1. Check and Lock Room Availability

**Purpose**: Check if a room is available and lock it for booking (prevents race conditions)

```http
POST /api/newBookings/bookings/check-availability
Authorization: Bearer <token>
Content-Type: application/json
```

**Request Body**:
```json
{
  "roomId": "648f7b2e9d1234567890abcd",
  "date": "2024-01-15",
  "timeSlot": "10:00",
  "durationMinutes": 60
}
```

**Success Response** (200):
```json
{
  "success": true,
  "message": "Room is available and locked for booking",
  "data": {
    "available": true,
    "lockId": "lock_uuid_timestamp",
    "expiresAt": "2024-01-15T10:05:00.000Z",
    "lockDurationMinutes": 5
  }
}
```

**Unavailable Response** (409):
```json
{
  "success": false,
  "code": "ROOM_UNAVAILABLE",
  "message": "Room has conflicting booking",
  "data": {
    "available": false,
    "reason": "Room has conflicting booking",
    "conflictingBooking": { /* booking details */ }
  }
}
```

### 2. Get Room Day Availability

**Purpose**: Get all time slots for a room on a specific day with availability flags

```http
GET /api/newBookings/bookings/room-day-availability/:roomId/:date
```

**Example**: `GET /api/newBookings/bookings/room-day-availability/648f7b2e9d1234567890abcd/2024-01-15`

**Response** (200):
```json
{
  "success": true,
  "message": "Room day availability retrieved successfully",
  "data": {
    "roomId": "648f7b2e9d1234567890abcd",
    "date": "2024-01-15",
    "timeSlots": [
      {
        "time": "08:00",
        "available": true,
        "reason": "Room is available",
        "isLocked": false,
        "conflictingBooking": null
      },
      {
        "time": "08:30",
        "available": true,
        "reason": "Room is available",
        "isLocked": false,
        "conflictingBooking": null
      },
      {
        "time": "09:00",
        "available": false,
        "reason": "Room has conflicting booking",
        "isLocked": false,
        "conflictingBooking": { /* booking details */ }
      }
    ]
  }
}
```

### 3. Release Lock

**Purpose**: Release a room lock (used when user cancels booking process)

```http
POST /api/newBookings/bookings/release-lock
Authorization: Bearer <token>
Content-Type: application/json
```

**Request Body**:
```json
{
  "roomId": "648f7b2e9d1234567890abcd",
  "lockId": "lock_uuid_timestamp"
}
```

**Response** (200):
```json
{
  "success": true,
  "message": "Lock released successfully"
}
```

### 4. Create Booking (Updated)

**Purpose**: Create a booking using a valid lock

```http
POST /api/newBookings/bookings
Authorization: Bearer <token>
Content-Type: application/json
```

**Request Body** (now requires `lockId`):
```json
{
  "roomId": "648f7b2e9d1234567890abcd",
  "title": "Team Meeting",
  "organizerUserId": "648f7b2e9d1234567890xyz1",
  "inviteeUserIds": ["648f7b2e9d1234567890xyz2"],
  "start": "2024-01-15T10:00:00.000Z",
  "durationMinutes": 60,
  "lockId": "lock_uuid_timestamp"
}
```

**Success Response** (201):
```json
{
  "success": true,
  "message": "Booking created successfully",
  "data": {
    "booking": { /* booking details */ }
  }
}
```

**Lock Expired Response** (409):
```json
{
  "success": false,
  "code": "LOCK_EXPIRED",
  "message": "Booking lock has expired or is invalid. Please check availability again.",
  "lockStatus": { /* lock details */ }
}
```

## Frontend Integration Guide

### Step 1: Check Availability Before Showing Booking Form

```javascript
async function checkRoomAvailability(roomId, date, timeSlot, duration) {
  try {
    const response = await fetch('/api/newBookings/bookings/check-availability', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        roomId,
        date,
        timeSlot,
        durationMinutes: duration
      })
    });

    const result = await response.json();
    
    if (result.success) {
      // Room is available and locked - store lockId
      const lockId = result.data.lockId;
      const expiresAt = result.data.expiresAt;
      
      // Show booking form with countdown timer
      showBookingForm(lockId, expiresAt);
      
      return { available: true, lockId, expiresAt };
    } else {
      // Room is not available - show error
      showAvailabilityError(result.message);
      return { available: false, reason: result.message };
    }
  } catch (error) {
    console.error('Error checking availability:', error);
    throw error;
  }
}
```

### Step 2: Show Booking Form with Lock Timer

```javascript
function showBookingForm(lockId, expiresAt) {
  // Show the booking form
  document.getElementById('bookingForm').style.display = 'block';
  
  // Start countdown timer
  const countdown = setInterval(() => {
    const remaining = new Date(expiresAt) - new Date();
    
    if (remaining <= 0) {
      // Lock expired - hide form and show message
      clearInterval(countdown);
      hideBookingForm();
      showMessage('Lock expired. Please check availability again.', 'warning');
    } else {
      // Update countdown display
      const minutes = Math.floor(remaining / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);
      document.getElementById('lockTimer').textContent = 
        `Room reserved for ${minutes}:${seconds.toString().padStart(2, '0')}`;
    }
  }, 1000);
}
```

### Step 3: Create Booking with Lock ID

```javascript
async function createBooking(bookingData, lockId) {
  try {
    const response = await fetch('/api/newBookings/bookings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        ...bookingData,
        lockId: lockId
      })
    });

    const result = await response.json();
    
    if (result.success) {
      // Booking created successfully
      showSuccess('Booking created successfully!');
      resetForm();
    } else if (result.code === 'LOCK_EXPIRED') {
      // Lock expired during booking process
      showError('Lock expired. Please check availability again.');
      hideBookingForm();
    } else {
      // Other error
      showError(result.message);
    }
  } catch (error) {
    console.error('Error creating booking:', error);
    // Release lock on error
    await releaseLock(roomId, lockId);
    throw error;
  }
}
```

### Step 4: Release Lock on Cancel

```javascript
async function cancelBookingProcess(roomId, lockId) {
  try {
    await fetch('/api/newBookings/bookings/release-lock', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        roomId: roomId,
        lockId: lockId
      })
    });
    
    hideBookingForm();
    showMessage('Booking process cancelled.', 'info');
  } catch (error) {
    console.error('Error releasing lock:', error);
    // Lock will expire automatically, so don't block the UI
  }
}
```

## Room Model Updates

The Room model now includes:

- **`availabilityCache.dailySlots`**: Map of date strings to time slot arrays
- **`availabilityCache.lockInfo`**: Lock information for preventing concurrent bookings
- **Real-time methods**: `lockTimeSlot()`, `checkRealTimeAvailability()`, `markSlotsUnavailable()`

## Error Handling

### Common Error Codes

- **`ROOM_UNAVAILABLE`**: Room has conflicting booking or is locked
- **`LOCK_EXPIRED`**: Booking lock has expired (5-minute timeout)
- **`TIME_CONFLICT`**: Booking conflicts with existing reservation

### Lock Expiry

- Locks automatically expire after **5 minutes**
- Frontend should show countdown timer
- Users must complete booking before lock expires
- Expired locks are automatically cleaned up every 2 minutes

## Testing

Run the test script to verify the system works:

```bash
node scripts/testRealTimeAvailability.js
```

The test covers:
1. Initial availability checking
2. Lock creation and verification
3. Concurrent lock prevention
4. Lock status checking
5. Day availability retrieval
6. Booking confirmation
7. Post-booking availability updates

## Benefits

1. **🚫 Eliminates Race Conditions**: Prevents multiple users from booking the same slot
2. **⚡ Real-time Updates**: Availability changes are immediately reflected
3. **🔐 Secure Locking**: Temporary locks prevent conflicts during booking process
4. **🧹 Self-Cleaning**: Automatic lock expiry prevents deadlocks
5. **📊 Better UX**: Users see accurate availability and clear error messages

## Migration Notes

- **Existing bookings**: Continue to work without changes
- **Frontend updates**: Required to use new lock-based flow
- **Database**: New fields added to Room model (automatically created)
- **Backwards compatibility**: Old booking endpoints still work but without race condition protection
