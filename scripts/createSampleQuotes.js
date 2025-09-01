const mongoose = require('mongoose');
require('dotenv').config();

// Connect to MongoDB
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb+srv://MCS:MCSHOLDING@mcs0.yqtp5qi.mongodb.net/mcs?retryWrites=true&w=majority');
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error('Database connection error:', error);
    process.exit(1);
  }
};

// Create sample quotes
const createSampleQuotes = async () => {
  const Quote = require('../models/Quote');
  const User = require('../models/User');
  
  try {
    // Get admin user for createdBy field
    const adminUser = await User.findOne({ email: 'admin@mcsholdings.com' });
    if (!adminUser) {
      throw new Error('Admin user not found. Please ensure admin user exists.');
    }

    // Check if quotes already exist
    const existingQuotes = await Quote.find();
    if (existingQuotes.length > 0) {
      console.log(`✅ Found ${existingQuotes.length} existing quotes`);
      existingQuotes.forEach((quote, index) => {
        console.log(`   💬 ${index + 1}. "${quote.text.substring(0, 50)}..." - ${quote.author}`);
      });
      return existingQuotes;
    }

    console.log('💬 Creating sample motivational quotes...');

    const sampleQuotes = [
      {
        text: "Success is not final, failure is not fatal: it is the courage to continue that counts.",
        author: "Winston Churchill",
        category: "success",
        status: "active"
      },
      {
        text: "The way to get started is to quit talking and begin doing.",
        author: "Walt Disney",
        category: "motivational",
        status: "active"
      },
      {
        text: "Innovation distinguishes between a leader and a follower.",
        author: "Steve Jobs",
        category: "innovation",
        status: "active"
      },
      {
        text: "The best time to plant a tree was 20 years ago. The second best time is now.",
        author: "Chinese Proverb",
        category: "inspiration",
        status: "active"
      },
      {
        text: "Your limitation—it's only your imagination.",
        author: "Anonymous",
        category: "motivational",
        status: "active"
      },
      {
        text: "Great things never come from comfort zones.",
        author: "Anonymous",
        category: "inspiration",
        status: "active"
      },
      {
        text: "Dream it. Wish it. Do it.",
        author: "Anonymous",
        category: "motivational",
        status: "active"
      },
      {
        text: "Success doesn't just find you. You have to go out and get it.",
        author: "Anonymous",
        category: "success",
        status: "active"
      },
      {
        text: "The harder you work for something, the greater you'll feel when you achieve it.",
        author: "Anonymous",
        category: "success",
        status: "active"
      },
      {
        text: "Dream bigger. Do bigger.",
        author: "Anonymous",
        category: "inspiration",
        status: "active"
      },
      {
        text: "Don't stop when you're tired. Stop when you're done.",
        author: "Anonymous",
        category: "motivational",
        status: "active"
      },
      {
        text: "Wake up with determination. Go to bed with satisfaction.",
        author: "Anonymous",
        category: "motivational",
        status: "active"
      },
      {
        text: "Do something today that your future self will thank you for.",
        author: "Sean Wise",
        category: "wisdom",
        status: "active"
      },
      {
        text: "Little things make big days.",
        author: "Anonymous",
        category: "inspiration",
        status: "active"
      },
      {
        text: "It's going to be hard, but hard does not mean impossible.",
        author: "Anonymous",
        category: "motivational",
        status: "active"
      },
      {
        text: "Don't wait for opportunity. Create it.",
        author: "Anonymous",
        category: "leadership",
        status: "active"
      },
      {
        text: "Sometimes we're tested not to show our weaknesses, but to discover our strengths.",
        author: "Anonymous",
        category: "wisdom",
        status: "active"
      },
      {
        text: "The key to success is to focus on goals, not obstacles.",
        author: "Anonymous",
        category: "success",
        status: "active"
      },
      {
        text: "Dream it. Believe it. Build it.",
        author: "Anonymous",
        category: "innovation",
        status: "active"
      },
      {
        text: "What lies behind us and what lies before us are tiny matters compared to what lies within us.",
        author: "Ralph Waldo Emerson",
        category: "wisdom",
        status: "active"
      }
    ];

    const createdQuotes = [];
    for (const quoteData of sampleQuotes) {
      // Add the admin user as creator
      quoteData.createdBy = adminUser._id;
      
      const quote = new Quote(quoteData);
      await quote.save();
      createdQuotes.push(quote);
      console.log(`✅ Created: "${quote.text.substring(0, 50)}..." - ${quote.author}`);
    }

    console.log(`\n🎉 Successfully created ${createdQuotes.length} sample quotes!`);
    return createdQuotes;

  } catch (error) {
    console.error('❌ Error creating sample quotes:', error);
    throw error;
  }
};

// Main function
const main = async () => {
  try {
    await connectDB();
    await createSampleQuotes();
    console.log('\n✅ Sample quotes setup complete!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Setup failed:', error);
    process.exit(1);
  }
};

if (require.main === module) {
  main();
}

module.exports = { createSampleQuotes };
