const fs = require('fs');
const path = require('path');

console.log('🔧 Email Setup for Simple Booking System');
console.log('='.repeat(50));

// Check if .env file exists
const envPath = path.join(__dirname, '..', '.env');
const envExists = fs.existsSync(envPath);

console.log(`📁 .env file location: ${envPath}`);
console.log(`📋 .env file exists: ${envExists ? '✅ Yes' : '❌ No'}`);

if (envExists) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  const hasEmailUser = envContent.includes('ALERT_EMAIL_USER');
  const hasEmailPass = envContent.includes('ALERT_EMAIL_PASS');
  
  console.log('\n🔍 Current email configuration:');
  console.log(`📧 ALERT_EMAIL_USER configured: ${hasEmailUser ? '✅ Yes' : '❌ No'}`);
  console.log(`🔑 ALERT_EMAIL_PASS configured: ${hasEmailPass ? '✅ Yes' : '❌ No'}`);
  
  if (!hasEmailUser || !hasEmailPass) {
    console.log('\n📝 To enable email functionality, add these lines to your .env file:');
    console.log('---');
    console.log('ALERT_EMAIL_USER=your-email@gmail.com');
    console.log('ALERT_EMAIL_PASS=your-app-password');
    console.log('---');
    console.log('\n💡 For Gmail users:');
    console.log('1. Enable 2-Factor Authentication on your Google account');
    console.log('2. Generate an App Password: https://myaccount.google.com/apppasswords');
    console.log('3. Use the App Password (not your regular password) in ALERT_EMAIL_PASS');
  } else {
    console.log('\n✅ Email configuration appears to be set up!');
  }
} else {
  console.log('\n❌ No .env file found. Please create one with:');
  console.log('---');
  console.log('ALERT_EMAIL_USER=your-email@gmail.com');
  console.log('ALERT_EMAIL_PASS=your-app-password');
  console.log('---');
}

console.log('\n🧪 After setting up email credentials, you can test with:');
console.log('node scripts/testSimpleBookingSystem.js');

console.log('\n✅ Email setup guide completed');
