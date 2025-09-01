const mongoose = require('mongoose');
const MeetingRoom = require('../models/MeetingRoom');
const User = require('../models/User');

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

async function createFlexibleRooms() {
  console.log('🏢 Creating Sample Rooms with Flexible Availability');
  console.log('='.repeat(60));
  
  try {
    await connectDB();
    
    // Get admin user to assign as creator
    let adminUser = await User.findOne({ role: 'admin' });
    if (!adminUser) {
      console.log('⚠️ No admin user found, creating default admin...');
      adminUser = await User.create({
        name: 'System Admin',
        email: 'admin@mcsholding.com',
        password: 'admin123', // This should be hashed in real implementation
        role: 'admin',
        isActive: true
      });
      console.log('✅ Created admin user');
    }
    
    console.log(`👤 Using admin: ${adminUser.name} (${adminUser._id})`);
    
    const flexibleRooms = [
      {
        name: 'Executive Conference Room',
        description: 'Premium conference room for executive meetings with flexible morning and afternoon availability',
        capacity: 12,
        location: {
          building: 'Main Building',
          floor: '3rd Floor',
          room: 'Room 301',
          fullAddress: 'Main Building, 3rd Floor, Room 301'
        },
        amenities: [
          { name: '75" 4K Display', description: 'Ultra HD smart display', isAvailable: true },
          { name: 'Video Conferencing', description: 'Professional Zoom/Teams setup', isAvailable: true },
          { name: 'Wireless Presentation', description: 'AirPlay & Chromecast', isAvailable: true },
          { name: 'Climate Control', description: 'Individual AC control', isAvailable: true },
          { name: 'Premium Audio', description: 'Surround sound system', isAvailable: true }
        ],
        equipment: [
          { name: 'Executive Chairs', quantity: 12, condition: 'excellent' },
          { name: 'Conference Table', quantity: 1, condition: 'excellent' },
          { name: 'Whiteboard', quantity: 1, condition: 'good' }
        ],
        availability: {
          isActive: true,
          weeklySchedule: {
            monday: [
              { from: '08:00', to: '11:00', isAvailable: true },
              { from: '13:00', to: '17:00', isAvailable: true }
            ],
            tuesday: [
              { from: '09:00', to: '12:00', isAvailable: true },
              { from: '14:00', to: '16:30', isAvailable: true }
            ],
            wednesday: [
              { from: '08:30', to: '11:30', isAvailable: true },
              { from: '13:30', to: '17:00', isAvailable: true }
            ],
            thursday: [
              { from: '08:00', to: '12:00', isAvailable: true },
              { from: '14:00', to: '17:00', isAvailable: true }
            ],
            friday: [
              { from: '08:00', to: '11:00', isAvailable: true },
              { from: '13:00', to: '15:30', isAvailable: true }
            ],
            saturday: [
              { from: '09:00', to: '13:00', isAvailable: true }
            ],
            sunday: []
          },
          dailyAvailability: [], // Will be populated when bookings are made
          timeSlotDuration: 30,
          minBookingDuration: 30,
          maxBookingDuration: 240,
          advanceBookingLimit: 30,
          bookingBuffer: 15
        },
        status: 'active',
        priority: 10,
        createdBy: adminUser._id
      },
      
      {
        name: 'Creative Workshop Room',
        description: 'Modern room designed for brainstorming and creative sessions',
        capacity: 8,
        location: {
          building: 'Main Building',
          floor: '2nd Floor',
          room: 'Room 205',
          fullAddress: 'Main Building, 2nd Floor, Room 205'
        },
        amenities: [
          { name: 'Smart Whiteboard', description: 'Interactive digital whiteboard', isAvailable: true },
          { name: 'Projector', description: '4K laser projector', isAvailable: true },
          { name: 'Flexible Seating', description: 'Movable furniture', isAvailable: true },
          { name: 'High-Speed WiFi', description: 'Dedicated network', isAvailable: true },
          { name: 'Power Outlets', description: 'Multiple USB-C ports', isAvailable: true }
        ],
        equipment: [
          { name: 'Movable Chairs', quantity: 8, condition: 'good' },
          { name: 'Standing Desk', quantity: 2, condition: 'excellent' },
          { name: 'Flip Charts', quantity: 3, condition: 'good' }
        ],
        availability: {
          isActive: true,
          weeklySchedule: {
            monday: [
              { from: '10:00', to: '12:30', isAvailable: true },
              { from: '14:00', to: '17:30', isAvailable: true }
            ],
            tuesday: [
              { from: '08:30', to: '11:00', isAvailable: true },
              { from: '13:00', to: '16:00', isAvailable: true }
            ],
            wednesday: [
              { from: '09:00', to: '11:30', isAvailable: true },
              { from: '14:30', to: '17:00', isAvailable: true }
            ],
            thursday: [
              { from: '08:00', to: '10:30', isAvailable: true },
              { from: '13:30', to: '16:30', isAvailable: true }
            ],
            friday: [
              { from: '09:30', to: '12:00', isAvailable: true },
              { from: '14:00', to: '16:30', isAvailable: true }
            ],
            saturday: [],
            sunday: []
          },
          dailyAvailability: [],
          timeSlotDuration: 30,
          minBookingDuration: 60,
          maxBookingDuration: 180,
          advanceBookingLimit: 14,
          bookingBuffer: 10
        },
        status: 'active',
        priority: 7,
        createdBy: adminUser._id
      },
      
      {
        name: 'Quick Meeting Pod',
        description: 'Small pod perfect for quick team sync-ups and 1-on-1 meetings',
        capacity: 4,
        location: {
          building: 'Main Building',
          floor: '1st Floor',
          room: 'Pod 101',
          fullAddress: 'Main Building, 1st Floor, Pod 101'
        },
        amenities: [
          { name: '32" Monitor', description: 'HD display for presentations', isAvailable: true },
          { name: 'Phone Conferencing', description: 'Built-in conference phone', isAvailable: true },
          { name: 'Whiteboard Wall', description: 'Writable wall surface', isAvailable: true },
          { name: 'Sound Isolation', description: 'Noise-canceling design', isAvailable: true }
        ],
        equipment: [
          { name: 'Ergonomic Chairs', quantity: 4, condition: 'good' },
          { name: 'Round Table', quantity: 1, condition: 'excellent' }
        ],
        availability: {
          isActive: true,
          weeklySchedule: {
            monday: [
              { from: '08:00', to: '10:00', isAvailable: true },
              { from: '11:00', to: '13:00', isAvailable: true },
              { from: '15:00', to: '17:00', isAvailable: true }
            ],
            tuesday: [
              { from: '09:00', to: '11:00', isAvailable: true },
              { from: '12:00', to: '14:00', isAvailable: true },
              { from: '15:30', to: '17:30', isAvailable: true }
            ],
            wednesday: [
              { from: '08:30', to: '10:30', isAvailable: true },
              { from: '11:30', to: '13:30', isAvailable: true },
              { from: '14:30', to: '16:30', isAvailable: true }
            ],
            thursday: [
              { from: '08:00', to: '10:00', isAvailable: true },
              { from: '11:00', to: '13:00', isAvailable: true },
              { from: '14:00', to: '16:00', isAvailable: true }
            ],
            friday: [
              { from: '09:00', to: '11:00', isAvailable: true },
              { from: '13:00', to: '15:00', isAvailable: true }
            ],
            saturday: [
              { from: '10:00', to: '12:00', isAvailable: true }
            ],
            sunday: []
          },
          dailyAvailability: [],
          timeSlotDuration: 30,
          minBookingDuration: 30,
          maxBookingDuration: 120,
          advanceBookingLimit: 7,
          bookingBuffer: 5
        },
        status: 'active',
        priority: 5,
        createdBy: adminUser._id
      },
      
      {
        name: 'Client Presentation Suite',
        description: 'Professional suite for client meetings and presentations',
        capacity: 15,
        location: {
          building: 'Main Building',
          floor: '4th Floor',
          room: 'Suite 401',
          fullAddress: 'Main Building, 4th Floor, Suite 401'
        },
        amenities: [
          { name: '85" LED Wall', description: 'Ultra-wide presentation display', isAvailable: true },
          { name: 'Professional Lighting', description: 'Adjustable LED lighting', isAvailable: true },
          { name: 'Premium Audio', description: 'Wireless microphone system', isAvailable: true },
          { name: 'Video Recording', description: 'Built-in recording capability', isAvailable: true },
          { name: 'Refreshment Bar', description: 'Coffee and water station', isAvailable: true }
        ],
        equipment: [
          { name: 'Executive Chairs', quantity: 15, condition: 'excellent' },
          { name: 'U-Shaped Table', quantity: 1, condition: 'excellent' },
          { name: 'Podium', quantity: 1, condition: 'good' }
        ],
        availability: {
          isActive: true,
          weeklySchedule: {
            monday: [
              { from: '09:00', to: '12:00', isAvailable: true },
              { from: '14:00', to: '17:00', isAvailable: true }
            ],
            tuesday: [
              { from: '08:00', to: '11:00', isAvailable: true },
              { from: '13:30', to: '16:30', isAvailable: true }
            ],
            wednesday: [
              { from: '10:00', to: '13:00', isAvailable: true },
              { from: '15:00', to: '17:30', isAvailable: true }
            ],
            thursday: [
              { from: '08:30', to: '11:30', isAvailable: true },
              { from: '13:00', to: '16:00', isAvailable: true }
            ],
            friday: [
              { from: '09:00', to: '12:00', isAvailable: true }
            ],
            saturday: [],
            sunday: []
          },
          dailyAvailability: [],
          timeSlotDuration: 30,
          minBookingDuration: 60,
          maxBookingDuration: 300,
          advanceBookingLimit: 60,
          bookingBuffer: 30
        },
        status: 'active',
        priority: 8,
        createdBy: adminUser._id
      }
    ];
    
    console.log(`📝 Creating ${flexibleRooms.length} rooms with flexible availability...`);
    
    // Delete any existing rooms first
    await MeetingRoom.deleteMany({});
    console.log('🗑️ Cleared existing rooms');
    
    const createdRooms = [];
    
    for (let i = 0; i < flexibleRooms.length; i++) {
      const roomData = flexibleRooms[i];
      console.log(`\n🏢 Creating room ${i + 1}: ${roomData.name}`);
      
      try {
        const room = await MeetingRoom.create(roomData);
        createdRooms.push(room);
        
        console.log(`   ✅ Created: ${room.name} (${room._id})`);
        console.log(`   📍 Location: ${room.location.fullAddress}`);
        console.log(`   👥 Capacity: ${room.capacity}`);
        console.log(`   🎯 Priority: ${room.priority}`);
        console.log(`   ⚙️ Amenities: ${room.amenities.length}`);
        
        // Display weekly schedule
        console.log('   📅 Weekly Schedule:');
        Object.entries(room.availability.weeklySchedule).forEach(([day, slots]) => {
          if (slots.length > 0) {
            const schedule = slots.map(slot => `${slot.from}-${slot.to}`).join(', ');
            console.log(`      ${day.charAt(0).toUpperCase() + day.slice(1)}: ${schedule}`);
          } else {
            console.log(`      ${day.charAt(0).toUpperCase() + day.slice(1)}: CLOSED`);
          }
        });
        
      } catch (roomError) {
        console.error(`   ❌ Error creating room ${roomData.name}:`, roomError.message);
      }
    }
    
    console.log('\n' + '='.repeat(60));
    console.log(`🎉 Successfully created ${createdRooms.length} flexible rooms!`);
    
    // Display summary
    console.log('\n📊 Room Summary:');
    createdRooms.forEach((room, index) => {
      const totalSlots = Object.values(room.availability.weeklySchedule)
        .flat()
        .filter(slot => slot.isAvailable).length;
      
      console.log(`   ${index + 1}. ${room.name}`);
      console.log(`      📍 ${room.location.fullAddress}`);
      console.log(`      👥 Capacity: ${room.capacity} | 🎯 Priority: ${room.priority}`);
      console.log(`      📅 Weekly slots: ${totalSlots} | ⏱️ Slot duration: ${room.availability.timeSlotDuration}min`);
    });
    
    console.log('\n🚀 Next Steps:');
    console.log('   1. Test the new flexible availability APIs');
    console.log('   2. Create some bookings to test availability updates');
    console.log('   3. Use the flexible availability endpoints:');
    console.log('      • GET /api/flexible-availability/all-rooms/2025-01-15');
    console.log('      • GET /api/flexible-availability/room/:roomId/date/2025-01-15');
    
  } catch (error) {
    console.error('❌ Error creating flexible rooms:', error);
    throw error;
  } finally {
    await mongoose.connection.close();
    console.log('\n✅ Database connection closed');
  }
}

// Run the script
if (require.main === module) {
  createFlexibleRooms()
    .then(() => {
      console.log('\n🎉 Flexible rooms creation completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Failed to create flexible rooms:', error);
      process.exit(1);
    });
}

module.exports = { createFlexibleRooms };
