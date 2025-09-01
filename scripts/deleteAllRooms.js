const mongoose = require('mongoose');
const MeetingRoom = require('../models/MeetingRoom');

async function connectDB() {
  try {
    const mongoURI = process.env.MONGODB_URI || 'mongodb+srv://MCS:MCSHOLDING@mcs0.yqtp5qi.mongodb.net/mcs?retryWrites=true&w=majority';
    const conn = await mongoose.connect(mongoURI);
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    process.exit(1);
  }
}

async function deleteAllRooms() {
  console.log('🗑️  Deleting All Existing Rooms');
  console.log('='.repeat(50));
  
  try {
    await connectDB();
    
    // Get current rooms count
    const currentRooms = await MeetingRoom.find({});
    console.log(`📋 Found ${currentRooms.length} existing rooms:`);
    
    currentRooms.forEach((room, index) => {
      console.log(`   ${index + 1}. ${room.name} (${room._id})`);
    });
    
    if (currentRooms.length === 0) {
      console.log('✅ No rooms to delete');
      return;
    }
    
    // Delete all rooms
    const deleteResult = await MeetingRoom.deleteMany({});
    console.log(`\n✅ Deleted ${deleteResult.deletedCount} rooms successfully`);
    
    // Verify deletion
    const remainingRooms = await MeetingRoom.countDocuments();
    if (remainingRooms === 0) {
      console.log('✅ All rooms deleted successfully');
    } else {
      console.log(`⚠️  ${remainingRooms} rooms still remain`);
    }
    
  } catch (error) {
    console.error('❌ Error deleting rooms:', error);
    throw error;
  } finally {
    await mongoose.connection.close();
    console.log('✅ Database connection closed');
  }
}

// Run deletion
if (require.main === module) {
  deleteAllRooms()
    .then(() => {
      console.log('\n🎉 Room deletion completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Room deletion failed:', error);
      process.exit(1);
    });
}

module.exports = { deleteAllRooms };
