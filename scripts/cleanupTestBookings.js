const mongoose = require('mongoose');
const Booking = require('../models/Booking');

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

async function cleanupTestBookings() {
  console.log('🧹 Cleaning up test bookings...');
  console.log('='.repeat(50));
  
  try {
    await connectDB();
    
    // Find test bookings
    const testBookings = await Booking.find({
      title: { $regex: /test/i }
    });
    
    console.log(`📋 Found ${testBookings.length} test bookings to clean up:`);
    
    for (const booking of testBookings) {
      console.log(`   • "${booking.title}" - ${booking.start} (${booking._id})`);
    }
    
    if (testBookings.length > 0) {
      const result = await Booking.deleteMany({
        title: { $regex: /test/i }
      });
      
      console.log(`✅ Deleted ${result.deletedCount} test bookings`);
    } else {
      console.log('✅ No test bookings to clean up');
    }
    
  } catch (error) {
    console.error('❌ Error cleaning up test bookings:', error);
  } finally {
    await mongoose.connection.close();
    console.log('✅ Database connection closed');
  }
}

// Run cleanup
if (require.main === module) {
  cleanupTestBookings()
    .then(() => {
      console.log('\n✅ Cleanup completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Cleanup failed:', error);
      process.exit(1);
    });
}

module.exports = { cleanupTestBookings };
