'use strict';

const dns = require('dns');
const mongoose = require('mongoose');
const env = require('./env');

let isConnected = false;

async function connectOnce() {
  await mongoose.connect(env.mongodbUri, {
    serverSelectionTimeoutMS: 8000,
  });
}

async function ensureSrvResolvable(uri) {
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
      '[MongoDB] MONGODB_URI is not configured yet in .env. Server will start, and Live Demo works locally; add MONGODB_URI to enable accounts & saved birthdays.'
    );
    return false;
  }

  mongoose.set('strictQuery', true);

  try {
    await ensureSrvResolvable(env.mongodbUri);
    await connectOnce();
    isConnected = true;
    console.log('[MongoDB] Connected successfully.');
    return true;
  } catch (err) {
    isConnected = false;
    console.error('[MongoDB] Connection failed:', err.message);
    return false;
  }
}

function getDBStatus() {
  return {
    configured: env.isMongoConfigured(),
    connected: isConnected && mongoose.connection.readyState === 1,
  };
}

module.exports = { connectDB, getDBStatus };
