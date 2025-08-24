const mongoose = require('mongoose');
const fs = require('fs').promises;
const path = require('path');
require('dotenv').config();

// Import models
const Photo = require('../models/Photo');

// Connect to database
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/mcs-portal');
    console.log('✅ Connected to MongoDB');
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    process.exit(1);
  }
};

// Delete all files from uploads directory
const deleteUploadedFiles = async () => {
  try {
    const uploadsPath = path.join(__dirname, '..', 'uploads', 'images');
    const thumbnailsPath = path.join(uploadsPath, 'thumbnails');
    
    console.log('🗂️  Deleting files from uploads directory...');
    
    // Delete all files in main images directory
    try {
      const files = await fs.readdir(uploadsPath);
      const imageFiles = files.filter(file => file !== 'thumbnails');
      
      for (const file of imageFiles) {
        const filePath = path.join(uploadsPath, file);
        try {
          await fs.unlink(filePath);
          console.log(`   ✅ Deleted: ${file}`);
        } catch (error) {
          console.log(`   ⚠️  Could not delete ${file}: ${error.message}`);
        }
      }
      
      console.log(`📁 Deleted ${imageFiles.length} main images`);
    } catch (error) {
      console.log(`⚠️  Could not read main images directory: ${error.message}`);
    }
    
    // Delete all files in thumbnails directory
    try {
      const thumbnailFiles = await fs.readdir(thumbnailsPath);
      
      for (const file of thumbnailFiles) {
        const filePath = path.join(thumbnailsPath, file);
        try {
          await fs.unlink(filePath);
          console.log(`   ✅ Deleted thumbnail: ${file}`);
        } catch (error) {
          console.log(`   ⚠️  Could not delete thumbnail ${file}: ${error.message}`);
        }
      }
      
      console.log(`📁 Deleted ${thumbnailFiles.length} thumbnails`);
    } catch (error) {
      console.log(`⚠️  Could not read thumbnails directory: ${error.message}`);
    }
    
  } catch (error) {
    console.error('❌ Error deleting uploaded files:', error);
  }
};

// Delete all photo records from database
const deletePhotoRecords = async () => {
  try {
    console.log('🗄️  Deleting photo records from database...');
    
    // Get count before deletion
    const beforeCount = await Photo.countDocuments();
    console.log(`📊 Found ${beforeCount} photo records in database`);
    
    if (beforeCount === 0) {
      console.log('✅ No photo records to delete');
      return;
    }
    
    // Delete all photo records
    const result = await Photo.deleteMany({});
    
    console.log(`✅ Deleted ${result.deletedCount} photo records from database`);
    
    // Verify deletion
    const afterCount = await Photo.countDocuments();
    console.log(`📊 Remaining photo records: ${afterCount}`);
    
  } catch (error) {
    console.error('❌ Error deleting photo records:', error);
  }
};

// Main cleanup function
const cleanupAllImages = async () => {
  console.log('🧹 Starting complete image cleanup...\n');
  
  try {
    // Connect to database
    await connectDB();
    
    // Delete files from filesystem
    await deleteUploadedFiles();
    console.log('');
    
    // Delete records from database
    await deletePhotoRecords();
    console.log('');
    
    console.log('✅ Image cleanup completed successfully!');
    console.log('🎯 All images have been removed from:');
    console.log('   - Filesystem (uploads/images/)');
    console.log('   - Database (Photo collection)');
    console.log('');
    console.log('🚀 Your website is now ready for fresh S3 uploads!');
    
  } catch (error) {
    console.error('❌ Error during cleanup:', error);
  } finally {
    // Close database connection
    try {
      await mongoose.connection.close();
      console.log('🔐 Database connection closed');
    } catch (error) {
      console.error('⚠️  Error closing database connection:', error);
    }
    process.exit(0);
  }
};

// Run cleanup if script is executed directly
if (require.main === module) {
  cleanupAllImages();
}

module.exports = { cleanupAllImages, deleteUploadedFiles, deletePhotoRecords };
