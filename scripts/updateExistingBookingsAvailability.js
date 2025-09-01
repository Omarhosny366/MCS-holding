const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Room = require('../models/Room');
const roomAvailabilityService = require('../services/roomAvailabilityService');

async function connectDB() {
  try {
    // Use the same connection string as the main app
    const mongoURI = process.env.MONGODB_URI || 'mongodb+srv://MCS:MCSHOLDING@mcs0.yqtp5qi.mongodb.net/mcs?retryWrites=true&w=majority';
    const conn = await mongoose.connect(mongoURI);
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    console.log(`✅ Database: ${conn.connection.name}`);
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    process.exit(1);
  }
}

async function updateExistingBookingsAvailability() {
  console.log('🔄 Updating existing bookings in room availability cache...');
  console.log('='.repeat(60));
  
  try {
    await connectDB();
    
    // Get all confirmed bookings
    const bookings = await Booking.find({ status: 'confirmed' }).populate('roomId');
    
    console.log(`📋 Found ${bookings.length} confirmed bookings to process`);
    
    let processed = 0;
    let errors = 0;
    
    for (const booking of bookings) {
      try {
        console.log(`\n📌 Processing booking: ${booking.title}`);
        console.log(`   🏢 Room: ${booking.roomId?.name || 'Unknown'}`);
        console.log(`   📅 Start: ${booking.start}`);
        console.log(`   ⏰ Duration: ${booking.durationMinutes} minutes`);
        
        if (!booking.roomId) {
          console.log('   ⚠️  Skipping - no room associated');
          continue;
        }
        
        const startTime = new Date(booking.start);
        const timeSlot = startTime.toTimeString().slice(0, 5); // Format: "HH:MM"
        
        // Update room availability cache
        await roomAvailabilityService.confirmBookingAndUpdateAvailability(
          booking.roomId._id,
          startTime,
          timeSlot,
          booking.durationMinutes,
          null // No lock ID for existing bookings
        );
        
        processed++;
        console.log(`   ✅ Updated availability cache`);
        
      } catch (error) {
        errors++;
        console.error(`   ❌ Error processing booking ${booking._id}:`, error.message);
      }
    }
    
    console.log(`\n📊 Summary:`);
    console.log(`   ✅ Successfully processed: ${processed} bookings`);
    console.log(`   ❌ Errors: ${errors} bookings`);
    console.log(`   📋 Total: ${bookings.length} bookings`);
    
    if (processed > 0) {
      console.log('\n🎉 Room availability cache has been updated!');
      console.log('   The UI should now correctly show booked time slots as unavailable.');
    }
    
  } catch (error) {
    console.error('❌ Script failed:', error.message);
    console.error('Stack trace:', error.stack);
  } finally {
    await mongoose.connection.close();
    console.log('✅ Database connection closed');
  }
}

// Run the script
if (require.main === module) {
  updateExistingBookingsAvailability()
    .then(() => {
      console.log('\n✅ Script completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Script failed:', error);
      process.exit(1);
    });
}

module.exports = { updateExistingBookingsAvailability };
