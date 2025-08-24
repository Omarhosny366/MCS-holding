// Test only the S3 permissions needed for the MCS Portal app
require('dotenv').config();
const AWS = require('aws-sdk');

console.log('🎯 Testing MCS Portal S3 Permissions...\n');

AWS.config.update({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION
});

const s3 = new AWS.S3();
const bucketName = process.env.AWS_S3_BUCKET_NAME;

async function testAppPermissions() {
  console.log('📋 Configuration:');
  console.log('Bucket:', bucketName);
  console.log('Region:', process.env.AWS_REGION);
  console.log('User: Jmcsportaluser');
  console.log('');

  // Test 1: List objects in specific bucket (needed for the app)
  console.log('🧪 Test 1: List objects in jmcsportal bucket...');
  try {
    const objects = await s3.listObjectsV2({ 
      Bucket: bucketName,
      MaxKeys: 5,
      Prefix: 'images/'
    }).promise();
    console.log('✅ SUCCESS: Can list objects in bucket');
    console.log('📊 Found', objects.KeyCount, 'objects in images/ folder');
    if (objects.Contents && objects.Contents.length > 0) {
      console.log('Sample objects:', objects.Contents.map(o => o.Key).slice(0, 3));
    }
  } catch (error) {
    console.log('❌ FAILED: Cannot list objects:', error.code, '-', error.message);
    return false;
  }

  console.log('');

  // Test 2: Upload a test image (core app functionality)
  console.log('🧪 Test 2: Test image upload to images/ folder...');
  try {
    const testKey = 'images/test-upload-' + Date.now() + '.txt';
    await s3.putObject({
      Bucket: bucketName,
      Key: testKey,
      Body: 'Test upload from MCS Portal - Image upload test',
      ContentType: 'text/plain',
      ACL: 'public-read'
    }).promise();
    console.log('✅ SUCCESS: Can upload to images/ folder');
    console.log('📤 Test file uploaded as:', testKey);
    
    // Test 3: Generate public URL (what the app does)
    const publicUrl = `https://${bucketName}.s3.${process.env.AWS_REGION}.amazonaws.com/${testKey}`;
    console.log('✅ SUCCESS: Public URL would be:', publicUrl);
    
    // Test 4: Delete test file (cleanup functionality) 
    await s3.deleteObject({ Bucket: bucketName, Key: testKey }).promise();
    console.log('✅ SUCCESS: Can delete objects - test file cleaned up');
    
    return true;
    
  } catch (error) {
    console.log('❌ FAILED: Cannot upload/delete:', error.code, '-', error.message);
    return false;
  }
}

async function main() {
  const success = await testAppPermissions();
  
  console.log('\n' + '='.repeat(50));
  if (success) {
    console.log('🎉 ALL TESTS PASSED!');
    console.log('✅ Your S3 upload should work perfectly now!');
    console.log('🚀 Ready to upload images via the Admin Panel');
  } else {
    console.log('❌ Some permissions are missing');
    console.log('💡 Check your MCS-S3-Access-Policy in AWS IAM');
  }
  console.log('='.repeat(50));
}

main().catch(console.error);
