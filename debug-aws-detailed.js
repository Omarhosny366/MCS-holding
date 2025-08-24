// Detailed AWS S3 debugging script
require('dotenv').config();
const AWS = require('aws-sdk');

console.log('🔍 Detailed AWS S3 Debug...\n');

// Configure AWS
AWS.config.update({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION
});

const s3 = new AWS.S3();
const bucketName = process.env.AWS_S3_BUCKET_NAME;

async function debugS3() {
  console.log('📋 Configuration:');
  console.log('Bucket:', bucketName);
  console.log('Region:', process.env.AWS_REGION);
  console.log('Access Key ID:', process.env.AWS_ACCESS_KEY_ID?.substring(0, 8) + '...');
  console.log('');

  // Test 1: List all buckets (basic AWS access)
  console.log('🧪 Test 1: List S3 buckets...');
  try {
    const buckets = await s3.listBuckets().promise();
    console.log('✅ Can list buckets. Found', buckets.Buckets.length, 'bucket(s)');
    console.log('Available buckets:', buckets.Buckets.map(b => b.Name).join(', '));
    
    // Check if our bucket exists
    const bucketExists = buckets.Buckets.some(b => b.Name === bucketName);
    if (bucketExists) {
      console.log('✅ Target bucket "' + bucketName + '" exists');
    } else {
      console.log('❌ Target bucket "' + bucketName + '" NOT FOUND');
      console.log('💡 Create the bucket or check the bucket name');
      return;
    }
  } catch (error) {
    console.log('❌ Cannot list buckets:', error.code, '-', error.message);
    console.log('💡 This suggests basic AWS access is denied');
    return;
  }

  console.log('');

  // Test 2: Check bucket location
  console.log('🧪 Test 2: Get bucket location...');
  try {
    const location = await s3.getBucketLocation({ Bucket: bucketName }).promise();
    console.log('✅ Bucket location:', location.LocationConstraint || 'us-east-1');
  } catch (error) {
    console.log('❌ Cannot get bucket location:', error.code, '-', error.message);
  }

  console.log('');

  // Test 3: List objects in bucket
  console.log('🧪 Test 3: List objects in bucket...');
  try {
    const objects = await s3.listObjectsV2({ 
      Bucket: bucketName,
      MaxKeys: 5 
    }).promise();
    console.log('✅ Can list objects. Found', objects.KeyCount, 'objects');
    if (objects.Contents && objects.Contents.length > 0) {
      console.log('Sample objects:', objects.Contents.map(o => o.Key).slice(0, 3));
    }
  } catch (error) {
    console.log('❌ Cannot list objects:', error.code, '-', error.message);
    console.log('💡 This is the main issue - no ListBucket permission');
  }

  console.log('');

  // Test 4: Try to upload a small test object
  console.log('🧪 Test 4: Test upload permissions...');
  try {
    const testKey = 'test-connection-' + Date.now() + '.txt';
    await s3.putObject({
      Bucket: bucketName,
      Key: testKey,
      Body: 'Test upload from MCS Portal',
      ContentType: 'text/plain'
    }).promise();
    console.log('✅ Can upload objects - test file uploaded as:', testKey);
    
    // Clean up test file
    await s3.deleteObject({ Bucket: bucketName, Key: testKey }).promise();
    console.log('✅ Can delete objects - test file cleaned up');
    
  } catch (error) {
    console.log('❌ Cannot upload/delete objects:', error.code, '-', error.message);
    console.log('💡 No PutObject/DeleteObject permissions');
  }

  console.log('\n🎯 Diagnosis Complete!');
}

debugS3().catch(console.error);
