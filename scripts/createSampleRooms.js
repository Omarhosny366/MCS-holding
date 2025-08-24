const mongoose = require('mongoose');
require('dotenv').config();

// Connect to MongoDB
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb+srv://MCS:MCSHOLDING@mcs0.yqtp5qi.mongodb.net/mcs?retryWrites=true&w=majority');
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error('Database connection error:', error);
    process.exit(1);
  }
};

// Create sample meeting rooms
const createSampleRooms = async () => {
  const MeetingRoom = require('../models/MeetingRoom');
  const User = require('../models/User');
  
  try {
    // Get admin user for createdBy field
    const adminUser = await User.findOne({ email: 'admin@mcsholdings.com' });
    if (!adminUser) {
      throw new Error('Admin user not found. Please ensure admin user exists.');
    }

    // Check if rooms already exist
    const existingRooms = await MeetingRoom.find();
    if (existingRooms.length > 0) {
      console.log(`✅ Found ${existingRooms.length} existing meeting rooms`);
      existingRooms.forEach(room => {
        console.log(`   📍 ${room.name} (Capacity: ${room.capacity}, Status: ${room.status}, Active: ${room.availability.isActive})`);
      });
      return existingRooms;
    }

    console.log('🏢 Creating sample meeting rooms...');

    const sampleRooms = [
      {
        name: 'Conference Room A',
        description: 'Large conference room with AV equipment',
        capacity: 12,
        location: {
          building: 'Main Building',
          floor: '2nd Floor',
          room: 'Room 201',
          fullAddress: 'Main Building, 2nd Floor, Room 201'
        },
        amenities: [
          { name: 'Projector', description: '4K HD Projector', isAvailable: true },
          { name: 'Whiteboard', description: 'Large whiteboard', isAvailable: true },
          { name: 'Video Conferencing', description: 'Zoom/Teams compatible', isAvailable: true },
          { name: 'Air Conditioning', description: 'Climate control', isAvailable: true }
        ],
        equipment: [
          { name: 'Chairs', quantity: 12, condition: 'good' },
          { name: 'Conference Table', quantity: 1, condition: 'excellent' },
          { name: 'TV Screen', quantity: 1, condition: 'excellent' }
        ],
        availability: {
          isActive: true,
          operatingHours: {
            monday: { start: '08:00', end: '17:00', isClosed: false },
            tuesday: { start: '08:00', end: '17:00', isClosed: false },
            wednesday: { start: '08:00', end: '17:00', isClosed: false },
            thursday: { start: '08:00', end: '17:00', isClosed: false },
            friday: { start: '08:00', end: '17:00', isClosed: false },
            saturday: { start: '09:00', end: '13:00', isClosed: false },
            sunday: { start: '09:00', end: '13:00', isClosed: true }
          },
          timeSlotDuration: 30,
          minBookingDuration: 30,
          maxBookingDuration: 240,
          advanceBookingLimit: 30,
          bookingBuffer: 15
        },
        status: 'active',
        priority: 1
      },
      {
        name: 'Meeting Room B',
        description: 'Medium-sized meeting room for team discussions',
        capacity: 8,
        location: {
          building: 'Main Building',
          floor: '2nd Floor', 
          room: 'Room 205',
          fullAddress: 'Main Building, 2nd Floor, Room 205'
        },
        amenities: [
          { name: 'TV Screen', description: '55" TV with HDMI', isAvailable: true },
          { name: 'Whiteboard', description: 'Medium whiteboard', isAvailable: true },
          { name: 'Phone Conference', description: 'Conference phone system', isAvailable: true }
        ],
        equipment: [
          { name: 'Chairs', quantity: 8, condition: 'good' },
          { name: 'Round Table', quantity: 1, condition: 'good' }
        ],
        availability: {
          isActive: true,
          operatingHours: {
            monday: { start: '08:00', end: '16:00', isClosed: false },
            tuesday: { start: '08:00', end: '16:00', isClosed: false },
            wednesday: { start: '08:00', end: '16:00', isClosed: false },
            thursday: { start: '08:00', end: '16:00', isClosed: false },
            friday: { start: '08:00', end: '16:00', isClosed: false },
            saturday: { start: '08:00', end: '16:00', isClosed: true },
            sunday: { start: '08:00', end: '16:00', isClosed: true }
          },
          timeSlotDuration: 30,
          minBookingDuration: 30,
          maxBookingDuration: 180,
          advanceBookingLimit: 14,
          bookingBuffer: 10
        },
        status: 'active',
        priority: 2
      },
      {
        name: 'Huddle Room C',
        description: 'Small room for quick huddles and 1-on-1 meetings',
        capacity: 4,
        location: {
          building: 'Main Building',
          floor: '1st Floor',
          room: 'Room 105',
          fullAddress: 'Main Building, 1st Floor, Room 105'
        },
        amenities: [
          { name: 'Monitor', description: '27" monitor with wireless display', isAvailable: true },
          { name: 'Wireless Charging', description: 'Phone charging pad', isAvailable: true }
        ],
        equipment: [
          { name: 'Chairs', quantity: 4, condition: 'excellent' },
          { name: 'Small Table', quantity: 1, condition: 'excellent' }
        ],
        availability: {
          isActive: true,
          operatingHours: {
            monday: { start: '08:00', end: '16:00', isClosed: false },
            tuesday: { start: '08:00', end: '16:00', isClosed: false },
            wednesday: { start: '08:00', end: '16:00', isClosed: false },
            thursday: { start: '08:00', end: '16:00', isClosed: false },
            friday: { start: '08:00', end: '16:00', isClosed: false },
            saturday: { start: '08:00', end: '16:00', isClosed: true },
            sunday: { start: '08:00', end: '16:00', isClosed: true }
          },
          timeSlotDuration: 30,
          minBookingDuration: 30,
          maxBookingDuration: 120,
          advanceBookingLimit: 7,
          bookingBuffer: 5
        },
        status: 'active',
        priority: 3
      }
    ];

    const createdRooms = [];
    for (const roomData of sampleRooms) {
      // Add the admin user as creator
      roomData.createdBy = adminUser._id;
      
      const room = new MeetingRoom(roomData);
      await room.save();
      createdRooms.push(room);
      console.log(`✅ Created: ${room.name} (Capacity: ${room.capacity})`);
    }

    console.log(`\n🎉 Successfully created ${createdRooms.length} sample meeting rooms!`);
    return createdRooms;

  } catch (error) {
    console.error('❌ Error creating sample rooms:', error);
    throw error;
  }
};

// Main function
const main = async () => {
  try {
    await connectDB();
    await createSampleRooms();
    console.log('\n✅ Sample meeting rooms setup complete!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Setup failed:', error);
    process.exit(1);
  }
};

if (require.main === module) {
  main();
}

module.exports = { createSampleRooms };
