const mongoose = require('mongoose');

async function connectDB() {
  try {
    const mongoURI = process.env.MONGODB_URI || 'mongodb+srv://MCS:MCSHOLDING@mcs0.yqtp5qi.mongodb.net/mcs?retryWrites=true&w=majority';
    const conn = await mongoose.connect(mongoURI);
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    console.log(`✅ Database: ${conn.connection.name}`);
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    process.exit(1);
  }
}

async function checkCurrentRooms() {
  console.log('🔍 Checking Current Room Structure in Database');
  console.log('='.repeat(60));
  
  try {
    await connectDB();
    
    // Get all collections
    const collections = await mongoose.connection.db.listCollections().toArray();
    const roomCollections = collections.filter(col => 
      col.name.toLowerCase().includes('room') || 
      col.name.toLowerCase().includes('meetingroom')
    );
    
    console.log('📋 Available collections with "room" in name:');
    roomCollections.forEach(col => {
      console.log(`   • ${col.name}`);
    });
    
    // Check MeetingRooms collection
    console.log('\n🏢 Checking MeetingRooms collection...');
    try {
      const meetingRooms = await mongoose.connection.db.collection('meetingrooms').find({}).toArray();
      console.log(`   📊 Found ${meetingRooms.length} meeting rooms`);
      
      if (meetingRooms.length > 0) {
        console.log('\n📋 Sample MeetingRoom structure:');
        const sampleRoom = meetingRooms[0];
        console.log(JSON.stringify(sampleRoom, null, 2));
      } else {
        console.log('   ⚠️  No meeting rooms found in meetingrooms collection');
      }
    } catch (error) {
      console.log(`   ❌ Error accessing meetingrooms: ${error.message}`);
    }
    
    // Check Rooms collection
    console.log('\n🏠 Checking Rooms collection...');
    try {
      const rooms = await mongoose.connection.db.collection('rooms').find({}).toArray();
      console.log(`   📊 Found ${rooms.length} rooms`);
      
      if (rooms.length > 0) {
        console.log('\n📋 Sample Room structure:');
        const sampleRoom = rooms[0];
        console.log(JSON.stringify(sampleRoom, null, 2));
      } else {
        console.log('   ⚠️  No rooms found in rooms collection');
      }
    } catch (error) {
      console.log(`   ❌ Error accessing rooms: ${error.message}`);
    }
    
    // Check for any other potential room-related collections
    const otherCollections = ['bookings', 'booking', 'meetingbookings'];
    
    console.log('\n📋 Checking related collections for room references...');
    for (const collectionName of otherCollections) {
      try {
        const collection = mongoose.connection.db.collection(collectionName);
        const count = await collection.countDocuments();
        if (count > 0) {
          console.log(`   📊 ${collectionName}: ${count} documents`);
          
          // Get a sample to see room reference structure
          const sample = await collection.findOne({});
          if (sample && (sample.room || sample.roomId)) {
            console.log(`   🔗 Room reference in ${collectionName}:`, {
              room: sample.room,
              roomId: sample.roomId
            });
          }
        }
      } catch (error) {
        // Collection might not exist, that's okay
      }
    }
    
    console.log('\n🔧 Next Steps:');
    console.log('1. Based on the structure above, I\'ll update the room models');
    console.log('2. Ensure the simple booking system uses the correct model');
    console.log('3. Update any references in the booking system');
    
  } catch (error) {
    console.error('❌ Error checking rooms:', error);
  } finally {
    await mongoose.connection.close();
    console.log('\n✅ Database connection closed');
  }
}

// Run the check
if (require.main === module) {
  checkCurrentRooms()
    .then(() => {
      console.log('\n✅ Room structure check completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Check failed:', error);
      process.exit(1);
    });
}

module.exports = { checkCurrentRooms };
