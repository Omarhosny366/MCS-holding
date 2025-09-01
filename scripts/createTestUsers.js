require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

mongoose.connect(process.env.MONGODB_URI || 'mongodb+srv://mcsadmin:omaromarMCS@cluster0.yqtp5qi.mongodb.net/mcs')
.then(async () => {
  console.log('Connected to MongoDB');
  
  // Create test users if they don't exist
  const testUsers = [
    {
      name: 'John Doe',
      email: 'john.doe@mcsholding.com',
      age: 30,
      phone: '+1234567890',
      department: 'Information Technology',
      profile: { position: 'Software Developer' }
    },
    {
      name: 'Jane Smith',
      email: 'jane.smith@mcsholding.com',
      age: 28,
      phone: '+1234567891',
      department: 'Marketing',
      profile: { position: 'Marketing Manager' }
    },
    {
      name: 'Mike Johnson',
      email: 'mike.johnson@mcsholding.com',
      age: 35,
      phone: '+1234567892',
      department: 'Human Resources',
      profile: { position: 'HR Specialist' }
    },
    {
      name: 'Sarah Wilson',
      email: 'sarah.wilson@mcsholding.com',
      age: 32,
      phone: '+1234567893',
      department: 'Finance',
      profile: { position: 'Financial Analyst' }
    },
    {
      name: 'Alex Garcia',
      email: 'alex.garcia@mcsholding.com',
      age: 29,
      phone: '+1234567894',
      department: 'Sales',
      profile: { position: 'Sales Representative' }
    }
  ];
  
  for (let userData of testUsers) {
    const existingUser = await User.findOne({ email: userData.email });
    if (!existingUser) {
      const user = new User(userData);
      await user.save();
      console.log('✅ Created user:', userData.name, '(' + userData.email + ')');
    } else {
      console.log('ℹ️  User exists:', userData.name);
    }
  }
  
  // Test the search function
  console.log('\n🔍 Testing search...');
  const results = await User.searchUsers('john', { limit: 5 });
  console.log('Search results for "john":', results.length, 'users found');
  results.forEach(user => console.log('-', user.name, user.email));
  
  const marketingResults = await User.searchUsers('marketing', { limit: 10 });
  console.log('Search results for "marketing":', marketingResults.length, 'users found');
  marketingResults.forEach(user => console.log('-', user.name, user.email, user.department));
  
  process.exit(0);
})
.catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
