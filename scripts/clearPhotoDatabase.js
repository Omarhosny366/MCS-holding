const mongoose = require('mongoose');
require('dotenv').config();

// Import models
const Photo = require('../models/Photo');

// Connect to database
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/mcs-portal');
    console.log('✅ Connected to MongoDB');
    return true;
  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message);
    return false;
  }
};

// Clear all photo records from database
const clearPhotoDatabase = async () => {
  console.log('🗄️  Clearing all photo records from database...\n');
  
  try {
    // Connect to database
    const connected = await connectDB();
    if (!connected) {
      console.log('⚠️  Could not connect to database. Please make sure MongoDB is running.');
      console.log('💡 To start MongoDB, run: brew services start mongodb/brew/mongodb-community');
      return;
    }
    
    // Get count before deletion
    const beforeCount = await Photo.countDocuments();
    console.log(`📊 Found ${beforeCount} photo records in database`);
    
    if (beforeCount === 0) {
      console.log('✅ No photo records to delete');
    } else {
      // Delete all photo records
      const result = await Photo.deleteMany({});
      console.log(`✅ Deleted ${result.deletedCount} photo records from database`);
      
      // Verify deletion
      const afterCount = await Photo.countDocuments();
      console.log(`📊 Remaining photo records: ${afterCount}`);
    }
    
    console.log('\n🎯 Database cleanup completed!');
    console.log('🚀 Your database is now ready for fresh S3 uploads!');
    
  } catch (error) {
    console.error('❌ Error clearing photo database:', error);
  } finally {
    // Close database connection
    try {
      await mongoose.connection.close();
      console.log('\n🔐 Database connection closed');
    } catch (error) {
      console.error('⚠️  Error closing database connection:', error);
    }
    process.exit(0);
  }
};

// Run cleanup if script is executed directly
if (require.main === module) {
  clearPhotoDatabase();
}

module.exports = { clearPhotoDatabase };
