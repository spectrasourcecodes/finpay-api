// MongoDB connection configuration
const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    console.log("MONGODB_URI:", process.env.MONGODB_URI);
    // Remove deprecated options - they are no longer needed in Mongoose 7+
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    console.log(`📊 Database Name: ${conn.connection.name}`);
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    // More detailed error for debugging
    if (error.message.includes('ECONNREFUSED')) {
      console.error('⚠️ Please check:');
      console.error('   1. Your MongoDB Atlas connection string is correct');
      console.error('   2. Your IP address is whitelisted in MongoDB Atlas');
      console.error('   3. Your username and password are correct');
      console.error('   4. Your network allows outgoing connections to MongoDB Atlas');
    }
    process.exit(1);
  }
};

module.exports = connectDB;