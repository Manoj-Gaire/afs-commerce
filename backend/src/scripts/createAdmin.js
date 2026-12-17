import dns from 'node:dns';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';

// Same public-DNS workaround as server.js so Atlas SRV resolution works.
dns.setServers(['8.8.8.8', '1.1.1.1']);

const createAdmin = async () => {
  const [name, email, password] = process.argv.slice(2);
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanName = typeof name === 'string' ? name.trim() : '';

  if (!cleanName || !cleanEmail || typeof password !== 'string' || password.length < 8) {
    console.error(
      'Usage: npm run admin:create -- "<full name>" <email> <password>\n' +
        'Example: npm run admin:create -- "Store Owner" owner@example.com a-long-password',
    );
    process.exit(1);
  }

  await connectDB();

  const existing = await User.findOne({ email: cleanEmail });
  if (existing) {
    existing.role = 'admin';
    await existing.save();
    console.log(`Existing account promoted to admin: ${cleanEmail} (password unchanged).`);
    return;
  }

  const admin = await User.create({
    name: cleanName,
    email: cleanEmail,
    password,
    role: 'admin',
  });
  console.log(`Admin account created: ${admin.email}`);
};

createAdmin()
  .then(async () => {
    await mongoose.disconnect();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error(`Failed to create admin: ${error.message}`);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
