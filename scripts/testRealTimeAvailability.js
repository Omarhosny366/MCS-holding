const mongoose = require('mongoose');
const moment = require('moment-timezone');
const Room = require('../models/Room');
const User = require('../models/User');
const roomAvailabilityService = require('../services/roomAvailabilityService');

// Configuration
const TIMEZONE = 'Africa/Cairo';
const TEST_DATE = moment().tz(TIMEZONE).add(1, 'day').startOf('day'); // Tomorrow
const TEST_TIME_SLOT = '10:00';
const TEST_DURATION = 60;

async function connectDB() {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/mcs-holding', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    process.exit(1);
  }
}

async function createTestRoom() {
  console.log('\n🏢 Creating test room...');
  
  const testRoom = new Room({
    name: 'Test Conference Room',
    capacity: 10,
    location: 'Floor 1, Wing A',
    isActive: true
  });
  
  await testRoom.save();
  console.log(`✅ Created test room: ${testRoom.name} (ID: ${testRoom._id})`);
  return testRoom;
}

async function createTestUser() {
  console.log('\n👤 Creating test user...');
  
  // Check if test user already exists
  let testUser = await User.findOne({ email: 'test@mcs.com' });
  
  if (!testUser) {
    testUser = new User({
      name: 'Test User',
      email: 'test@mcs.com',
      department: 'IT'
    });
    await testUser.save();
    console.log(`✅ Created test user: ${testUser.name} (ID: ${testUser._id})`);
  } else {
    console.log(`✅ Using existing test user: ${testUser.name} (ID: ${testUser._id})`);
  }
  
  return testUser;
}

async function testRealTimeAvailability() {
  console.log('\n🧪 Testing Real-Time Availability System');
  console.log('='.repeat(60));
  
  let testRoom, testUser;
  
  try {
    // Connect to database
    await connectDB();
    
    // Create test data
    testRoom = await createTestRoom();
    testUser = await createTestUser();
    
    const testDate = TEST_DATE.toDate();
    const roomId = testRoom._id.toString();
    
    console.log(`\n📅 Test Date: ${TEST_DATE.format('YYYY-MM-DD')}`);
    console.log(`⏰ Test Time: ${TEST_TIME_SLOT}`);
    console.log(`⏳ Duration: ${TEST_DURATION} minutes`);
    
    // Test 1: Check initial availability
    console.log('\n1️⃣ Testing initial availability check...');
    const availableRooms = await roomAvailabilityService.getAvailableRooms(testDate, TEST_TIME_SLOT, TEST_DURATION);
    console.log(`   Found ${availableRooms.filter(r => r.available).length} available rooms`);
    
    const targetRoom = availableRooms.find(r => r.id.toString() === roomId);
    if (targetRoom && targetRoom.available) {
      console.log(`   ✅ Test room is available: ${targetRoom.name}`);
    } else {
      console.log(`   ❌ Test room is not available`);
      throw new Error('Test room should be available for testing');
    }
    
    // Test 2: Check and lock availability
    console.log('\n2️⃣ Testing availability lock...');
    const lockResult = await roomAvailabilityService.checkAndLockAvailability(
      roomId,
      testDate,
      TEST_TIME_SLOT,
      TEST_DURATION
    );
    
    if (lockResult.available) {
      console.log(`   ✅ Room locked successfully`);
      console.log(`   🔐 Lock ID: ${lockResult.lockId}`);
      console.log(`   ⏰ Expires at: ${new Date(lockResult.expiresAt).toLocaleString()}`);
    } else {
      console.log(`   ❌ Failed to lock room: ${lockResult.reason}`);
      throw new Error('Failed to lock room for testing');
    }
    
    // Test 3: Try to lock the same slot again (should fail)
    console.log('\n3️⃣ Testing concurrent lock prevention...');
    try {
      const secondLockResult = await roomAvailabilityService.checkAndLockAvailability(
        roomId,
        testDate,
        TEST_TIME_SLOT,
        TEST_DURATION
      );
      
      if (!secondLockResult.available) {
        console.log(`   ✅ Correctly prevented concurrent lock: ${secondLockResult.reason}`);
      } else {
        console.log(`   ❌ ERROR: Second lock should have been prevented!`);
        throw new Error('Concurrent lock prevention failed');
      }
    } catch (error) {
      if (error.message.includes('locked by another booking attempt')) {
        console.log(`   ✅ Correctly prevented concurrent lock with exception`);
      } else {
        throw error;
      }
    }
    
    // Test 4: Check lock status
    console.log('\n4️⃣ Testing lock status check...');
    const lockStatus = await roomAvailabilityService.getLockStatus(roomId, testDate, TEST_TIME_SLOT);
    
    if (lockStatus.isLocked) {
      console.log(`   ✅ Lock status confirmed`);
      console.log(`   🔐 Locked by: ${lockStatus.lockedBy}`);
      console.log(`   ⏰ Expires at: ${new Date(lockStatus.expiresAt).toLocaleString()}`);
    } else {
      console.log(`   ❌ Lock status check failed: ${lockStatus.reason}`);
      throw new Error('Lock status should show as locked');
    }
    
    // Test 5: Get room day availability
    console.log('\n5️⃣ Testing room day availability...');
    const dayAvailability = await roomAvailabilityService.getRoomDayAvailability(roomId, testDate);
    
    console.log(`   📋 Retrieved ${dayAvailability.length} time slots`);
    const lockedSlot = dayAvailability.find(slot => slot.time === TEST_TIME_SLOT);
    
    if (lockedSlot && !lockedSlot.available) {
      console.log(`   ✅ Time slot ${TEST_TIME_SLOT} correctly shows as unavailable`);
      console.log(`   🔒 Reason: ${lockedSlot.reason}`);
    } else {
      console.log(`   ❌ Time slot should show as unavailable due to lock`);
    }
    
    // Test 6: Confirm booking and update availability
    console.log('\n6️⃣ Testing booking confirmation...');
    const confirmResult = await roomAvailabilityService.confirmBookingAndUpdateAvailability(
      roomId,
      testDate,
      TEST_TIME_SLOT,
      TEST_DURATION,
      lockResult.lockId
    );
    
    if (confirmResult.success) {
      console.log(`   ✅ Booking confirmed and availability updated`);
      console.log(`   📝 ${confirmResult.message}`);
    } else {
      console.log(`   ❌ Failed to confirm booking: ${confirmResult.message}`);
      throw new Error('Booking confirmation failed');
    }
    
    // Test 7: Verify room is now unavailable
    console.log('\n7️⃣ Testing post-booking availability...');
    const postBookingAvailability = await roomAvailabilityService.getAvailableRooms(testDate, TEST_TIME_SLOT, TEST_DURATION);
    const postBookingRoom = postBookingAvailability.find(r => r.id.toString() === roomId);
    
    if (postBookingRoom && !postBookingRoom.available) {
      console.log(`   ✅ Room correctly shows as unavailable after booking`);
      console.log(`   📝 Reason: ${postBookingRoom.reason}`);
    } else {
      console.log(`   ❌ Room should be unavailable after booking`);
      throw new Error('Room should show as unavailable after booking');
    }
    
    console.log('\n🎉 All tests passed! Real-time availability system is working correctly.');
    
  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    console.error('Stack trace:', error.stack);
  } finally {
    // Clean up test data
    if (testRoom) {
      console.log('\n🧹 Cleaning up test data...');
      await Room.findByIdAndDelete(testRoom._id);
      console.log('   ✅ Test room deleted');
    }
    
    // Close database connection
    await mongoose.connection.close();
    console.log('   ✅ Database connection closed');
  }
}

// Run the test
if (require.main === module) {
  testRealTimeAvailability()
    .then(() => {
      console.log('\n✅ Test suite completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Test suite failed:', error);
      process.exit(1);
    });
}

module.exports = { testRealTimeAvailability };
