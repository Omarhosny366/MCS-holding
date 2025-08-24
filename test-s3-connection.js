// Quick test script to verify S3 connection
require('dotenv').config();
const AWS = require('aws-sdk');

console.log('🔍 Testing AWS S3 Connection...\n');

console.log('Environment Variables:');
console.log('AWS_ACCESS_KEY_ID:', process.env.AWS_ACCESS_KEY_ID ? 'SET' : 'MISSING');
console.log('AWS_SECRET_ACCESS_KEY:', process.env.AWS_SECRET_ACCESS_KEY ? 'SET' : 'MISSING');
console.log('AWS_S3_BUCKET_NAME:', process.env.AWS_S3_BUCKET_NAME || 'MISSING');
console.log('AWS_REGION:', process.env.AWS_REGION || 'MISSING');

if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
  console.log('\n❌ AWS credentials missing in .env file');
  process.exit(1);
}

// Configure AWS
AWS.config.update({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION
});

const s3 = new AWS.S3();

// Test S3 connection
async function testS3() {
  try {
    console.log('\n🔄 Testing S3 connection...');
    
    // Test bucket exists and we have access
    const result = await s3.headBucket({ Bucket: process.env.AWS_S3_BUCKET_NAME }).promise();
    console.log('✅ S3 Bucket accessible:', process.env.AWS_S3_BUCKET_NAME);
    
    // Test list objects permission
    const listResult = await s3.listObjectsV2({ 
      Bucket: process.env.AWS_S3_BUCKET_NAME,
      MaxKeys: 1 
    }).promise();
    console.log('✅ Can list objects in bucket');
    console.log('📊 Current objects in bucket:', listResult.KeyCount || 0);
    
    console.log('\n🎉 AWS S3 Connection SUCCESS!');
    console.log('Your upload should work now.');
    
  } catch (error) {
    console.log('\n❌ AWS S3 Connection FAILED:');
    console.log('Error Code:', error.code);
    console.log('Error Message:', error.message);
    
    if (error.code === 'InvalidAccessKeyId') {
      console.log('💡 Fix: Check your AWS_ACCESS_KEY_ID');
    } else if (error.code === 'SignatureDoesNotMatch') {
      console.log('💡 Fix: Check your AWS_SECRET_ACCESS_KEY');
    } else if (error.code === 'NoSuchBucket') {
      console.log('💡 Fix: Check your AWS_S3_BUCKET_NAME');
    } else if (error.code === 'AccessDenied') {
      console.log('💡 Fix: Check IAM user permissions for S3');
    }
  }
}

testS3();
