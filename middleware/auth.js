'use strict';

const User = require('../models/User');
const { connectDB, getDBStatus } = require('../config/db');
const { COOKIE_NAME, verifyAuthToken } = require('../utils/tokens');

async function requireDB(req, res, next) {
  try {
    const initial = getDBStatus();
    if (!initial.configured) {
      return res.status(503).json({
        success: false,
        code: 'DB_NOT_CONFIGURED',
        message: 'MongoDB is not configured yet. Please set MONGODB_URI in your environment variables.',
      });
    }

    if (!initial.connected) {
      await connectDB();
    }

    const status = getDBStatus();
    if (!status.connected) {
      return res.status(503).json({
        success: false,
        code: 'DB_UNAVAILABLE',
        message: 'Database connection is currently unavailable. Please check your MongoDB Atlas settings.',
      });
    }

    return next();
  } catch (err) {
    return next(err);
  }
}

async function requireAuth(req, res, next) {
  try {
    const token =
      (req.cookies && req.cookies[COOKIE_NAME]) ||
      (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')
        ? req.headers.authorization.slice(7).trim()
        : null);

    if (!token) {
      return res.status(401).json({
        success: false,
        code: 'UNAUTHORIZED',
        message: 'Please sign in to access this resource.',
      });
    }

    const decoded = verifyAuthToken(token);
    const user = await User.findById(decoded.sub);
    if (!user) {
      return res.status(401).json({
        success: false,
        code: 'UNAUTHORIZED',
        message: 'Your session is no longer valid. Please sign in again.',
      });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      code: 'INVALID_TOKEN',
      message: 'Session expired or invalid. Please sign in again.',
    });
  }
}

module.exports = { requireAuth, requireDB };
