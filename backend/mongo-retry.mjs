import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);
dns.setDefaultResultOrder('ipv4first');
import mongoose from 'mongoose';
import { env } from './src/config/env.js';

try {
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 20000 });
  console.log('MONGO_CONNECT_OK', mongoose.connection?.client?.topology?.description?.type);
  console.log('DB', mongoose.connection.name);
  await mongoose.disconnect();
} catch (error) {
  console.log('MONGO_CONNECT_FAIL', error?.name || 'Error', error?.message?.split('\n')[0] || '');
  process.exitCode = 1;
}
