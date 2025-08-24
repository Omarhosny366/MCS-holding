// Check what images are in S3 and test their URLs
require('dotenv').config();
const AWS = require('aws-sdk');

console.log('🔍 Checking S3 Images and URLs...\n');

AWS.config.update({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION
});

const s3 = new AWS.S3();
const bucketName = process.env.AWS_S3_BUCKET_NAME;

async function checkS3Images() {
  try {
    // List all objects in the bucket
    const objects = await s3.listObjectsV2({ 
      Bucket: bucketName 
    }).promise();
    
    console.log('📊 S3 Bucket Contents:');
    console.log('Total objects:', objects.KeyCount);
    console.log('');
    
    if (objects.Contents && objects.Contents.length > 0) {
      for (const obj of objects.Contents) {
        console.log('🖼️  Object:', obj.Key);
        console.log('   Size:', Math.round(obj.Size / 1024) + 'KB');
        console.log('   Last Modified:', obj.LastModified);
        
        // Generate the public URL
        const publicUrl = `https://${bucketName}.s3.${process.env.AWS_REGION}.amazonaws.com/${obj.Key}`;
        console.log('   Public URL:', publicUrl);
        
        // Test if the URL is accessible
        try {
          const response = await fetch(publicUrl, { method: 'HEAD' });
          if (response.ok) {
            console.log('   ✅ URL is publicly accessible');
          } else {
            console.log('   ❌ URL returns:', response.status, response.statusText);
          }
        } catch (error) {
          console.log('   ❌ URL access failed:', error.message);
        }
        console.log('');
      }
    } else {
      console.log('No objects found in bucket');
    }
    
  } catch (error) {
    console.error('Error checking S3:', error.message);
  }
}

checkS3Images();
