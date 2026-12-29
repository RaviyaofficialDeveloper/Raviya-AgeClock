'use strict';

const dns = require('dns');
const mongoose = require('mongoose');
const env = require('./env');

// Reuse MongoDB connection across Vercel warm serverless invocations
let cached = globalThis.__ageclockMongoose;
if (!cached) {
  cached = globalThis.__ageclockMongoose = { conn: null, promise: null };
}

async function ensureSrvResolvable(uri) {
  // Vercel/cloud DNS handles SRV cleanly; only run the quick DNS fallback locally
  if (env.isVercel) return;
  const match = uri.match(/^mongodb\+srv:\/\/(?:[^@/]+@)?([^/?]+)/i);
  if (!match) return;
  const srvHost = `_mongodb._tcp.${match[1]}`;
  const withTimeout = (promise, ms) =>
    Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error('DNS_SRV_TIMEOUT')), ms)),
    ]);

  try {
    await withTimeout(dns.promises.resolveSrv(srvHost), 2500);
  } catch {
    console.warn('[MongoDB] Local DNS SRV lookup failed or timed out; switching to public DNS (8.8.8.8, 1.1.1.1)...');
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }
}

async function connectDB() {
  if (!env.isMongoConfigured()) {
    console.warn(
      '[MongoDB] MONGODB_URI is not configured yet. Add MONGODB_URI to enable accounts & saved birthdays.'
    );
    return false;
  }

  // Already connected and healthy
  if (cached.conn && mongoose.connection.readyState === 1) {
    return true;
  }

  mongoose.set('strictQuery', true);

  if (!cached.promise) {
    cached.promise = (async () => {
      await ensureSrvResolvable(env.mongodbUri);
      await mongoose.connect(env.mongodbUri, {
        serverSelectionTimeoutMS: 8000,
        maxPoolSize: env.isVercel ? 5 : 10,
        bufferCommands: false,
      });
      return mongoose;
    })();
  }

  try {
    cached.conn = await cached.promise;
    console.log('[MongoDB] Connected successfully.');
    return true;
  } catch (err) {
    cached.promise = null;
    cached.conn = null;
    console.error('[MongoDB] Connection failed:', err.message);
    return false;
  }
}

function getDBStatus() {
  return {
    configured: env.isMongoConfigured(),
    connected: mongoose.connection.readyState === 1,
  };
}

module.exports = { connectDB, getDBStatus };
