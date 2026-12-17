import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);
import mongoose from 'mongoose';
import User from './src/models/User.js';

await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
const all = await User.find({}).select('+password').lean();
console.log('users:', all.map((u) => u.email));
for (const u of all) {
  console.log(u.email, 'ResetPass123!:', await u.comparePassword('ResetPass123!'), 'TestPass123!:', await u.comparePassword('TestPass123!'));
}
await mongoose.disconnect();
