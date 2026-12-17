import dns from 'node:dns';
import app from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

// Use public DNS servers + IPv4 preference so the MongoDB Atlas SRV lookup
// and Cloudinary API requests resolve reliably on Windows networks.
dns.setServers(['8.8.8.8', '1.1.1.1']);
dns.setDefaultResultOrder('ipv4first');

const startServer = async () => {
  try {
    await connectDB();

    app.listen(env.port, () => {
      console.log(`Server running in ${env.nodeEnv} mode on port ${env.port}`);
    });
  } catch (error) {
    console.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  }
};

startServer();