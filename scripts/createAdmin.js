const mongoose = require('mongoose');
const User = require('../models/User');
require('dotenv').config();

const createAdmin = async () => {
  try {
    // Connect to MongoDB
    const mongoURI = process.env.MONGODB_URI || 'mongodb+srv://MCS:MCSHOLDING@mcs0.yqtp5qi.mongodb.net/mcs?retryWrites=true&w=majority';
    await mongoose.connect(mongoURI);
    console.log('Connected to MongoDB');

    // Admin user details
    const adminData = {
      name: 'MCS Admin',
      email: 'admin@mcsholdings.com',
      password: 'MCSAdmin2024!',
      role: 'admin',
      profile: {
        phone: '+1-555-0100',
        department: 'Management',
        position: 'System Administrator'
      },
      preferences: {
        notifications: {
          email: true,
          push: true,
          announcements: true,
          benefits: true,
          bookings: true
        },
        theme: 'auto'
      }
    };

    // Check if admin already exists
    const existingAdmin = await User.findOne({ email: adminData.email });
    if (existingAdmin) {
      console.log('❌ Admin user already exists with this email:', adminData.email);
      console.log('Current admin details:');
      console.log('- Name:', existingAdmin.name);
      console.log('- Email:', existingAdmin.email);
      console.log('- Role:', existingAdmin.role);
      console.log('- Created:', existingAdmin.createdAt);
      return;
    }

    // Create admin user
    const adminUser = new User(adminData);
    await adminUser.save();

    console.log('\n🎉 Admin user created successfully!');
    console.log('─────────────────────────────────────');
    console.log('📧 Email:', adminData.email);
    console.log('🔒 Password:', adminData.password);
    console.log('👤 Role:', adminData.role);
    console.log('📱 Phone:', adminData.profile.phone);
    console.log('🏢 Department:', adminData.profile.department);
    console.log('💼 Position:', adminData.profile.position);
    console.log('─────────────────────────────────────');
    console.log('\n✅ Admin user saved to database!');
    console.log('🔗 You can now login with these credentials');

  } catch (error) {
    console.error('❌ Error creating admin user:', error.message);
    if (error.code === 11000) {
      console.log('Email already exists in database');
    }
  } finally {
    // Close connection
    await mongoose.connection.close();
    console.log('\nDatabase connection closed');
    process.exit(0);
  }
};

// Run the script
createAdmin();
