
import mongoose from 'mongoose';
import { env } from './env.js';

export const connectDB = async () => {
  try {
    console.log('Connecting to MongoDB Atlas...');

    const conn = await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 15000,
    });

    console.log('=================================');
    console.log('MongoDB Connected Successfully!');
    console.log(`Host: ${conn.connection.host}`);
    console.log(`Database: ${conn.connection.name}`);
    console.log('=================================');

    return true;

  } catch (error) {
    console.error('=================================');
    console.error('MongoDB Connection Failed!');
    console.error(`Error: ${error.message}`);
    console.error('=================================');

    throw error;
  }
};
