const mongoose = require('mongoose');
require('dotenv').config();

const Room = require('../models/Room');

// Connect to MongoDB
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✅ MongoDB connected for room creation');
  } catch (error) {
    console.error('❌ Database connection error:', error);
    process.exit(1);
  }
};

// Sample rooms data
const sampleRooms = [
  {
    name: 'Conference Room A',
    capacity: 10,
    location: 'Building A, Floor 1, Room 101',
    isActive: true
  },
  {
    name: 'Meeting Room B',
    capacity: 6,
    location: 'Building A, Floor 2, Room 205',
    isActive: true
  },
  {
    name: 'Executive Boardroom',
    capacity: 15,
    location: 'Building A, Floor 3, Room 301',
    isActive: true
  },
  {
    name: 'Training Room',
    capacity: 20,
    location: 'Building B, Floor 1, Room 110',
    isActive: true
  },
  {
    name: 'Small Meeting Pod',
    capacity: 4,
    location: 'Building A, Floor 1, Room 105',
    isActive: true
  }
];

// Create sample rooms
const createSampleRooms = async () => {
  try {
    console.log('🏢 Creating sample rooms...');

    // Clear existing rooms (optional)
    const existingCount = await Room.countDocuments();
    if (existingCount > 0) {
      console.log(`⚠️  Found ${existingCount} existing rooms. Skipping room creation.`);
      console.log('💡 Delete existing rooms if you want to recreate them.');
      return;
    }

    // Create new rooms
    const createdRooms = await Room.insertMany(sampleRooms);
    
    console.log(`✅ Successfully created ${createdRooms.length} sample rooms:`);
    createdRooms.forEach((room, index) => {
      console.log(`   ${index + 1}. ${room.name} (ID: ${room._id})`);
      console.log(`      📍 ${room.location}`);
      console.log(`      👥 Capacity: ${room.capacity}`);
      console.log('');
    });

    console.log('🎉 Sample rooms created successfully!');
    
  } catch (error) {
    console.error('❌ Error creating sample rooms:', error);
  }
};

// Main execution
const main = async () => {
  try {
    await connectDB();
    await createSampleRooms();
    
    console.log('\n🏁 Room creation completed. Closing database connection...');
    await mongoose.connection.close();
    process.exit(0);
    
  } catch (error) {
    console.error('❌ Error in main execution:', error);
    process.exit(1);
  }
};

// Run the script
if (require.main === module) {
  main();
}

module.exports = {
  createSampleRooms,
  sampleRooms
};