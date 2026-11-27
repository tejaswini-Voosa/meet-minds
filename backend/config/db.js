import mongoose from 'mongoose';
import dotenv from 'dotenv';
import dns from 'dns';

// Configure Node.js DNS resolver to use Google & Cloudflare servers
// This fixes querySrv ECONNREFUSED MongoDB Atlas SRV lookup failures inside sandboxed network environments
dns.setServers(['8.8.8.8', '1.1.1.1']);

dotenv.config();

export const connectDB = async () => {
  try {
    console.log('Attempting to connect to MongoDB Atlas database...');
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    console.log(`MongoDB Connected successfully: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB Connection Error: ${error.message}`);
    console.log('Database connection failed. Ensure your connection URI is valid and that the network allows DNS SRV resolving.');
  }
};
