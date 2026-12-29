'use strict';

const dotenv = require('dotenv');
dotenv.config();

function isPlaceholder(value) {
  if (!value || typeof value !== 'string') return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return /^(YOUR_|REPLACE_|CHANGE_ME)/i.test(trimmed);
}

const config = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',

  // MongoDB Atlas
  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  isMongoConfigured() {
    return !isPlaceholder(this.mongodbUri) && /^mongodb(\+srv)?:\/\//i.test(this.mongodbUri);
  },

  // JWT
  jwtSecret: (process.env.JWT_SECRET || '').trim(),
  jwtExpiresIn: (process.env.JWT_EXPIRES_IN || '7d').trim(),

  // Gmail / SMTP
  email: {
    host: (process.env.EMAIL_HOST || 'smtp.gmail.com').trim(),
    port: Number(process.env.EMAIL_PORT) || 587,
    secure: String(process.env.EMAIL_SECURE || 'false').toLowerCase() === 'true',
    user: (process.env.EMAIL_USER || '').trim(),
    pass: (process.env.EMAIL_PASS || '').trim(),
  },
  isEmailConfigured() {
    return !isPlaceholder(this.email.user) && !isPlaceholder(this.email.pass);
  },

  // Website Branding
  appName: (process.env.APP_NAME || 'Raviya AgeClock').trim(),
  appUrl: (process.env.APP_URL || 'http://localhost:5000').trim().replace(/\/+$/, ''),
  supportEmail: (process.env.SUPPORT_EMAIL || '').trim(),

  // Cloudinary
  cloudinary: {
    cloudName: (process.env.CLOUDINARY_CLOUD_NAME || '').trim(),
    apiKey: (process.env.CLOUDINARY_API_KEY || '').trim(),
    apiSecret: (process.env.CLOUDINARY_API_SECRET || '').trim(),
  },
  isCloudinaryConfigured() {
    return (
      !isPlaceholder(this.cloudinary.cloudName) &&
      !isPlaceholder(this.cloudinary.apiKey) &&
      !isPlaceholder(this.cloudinary.apiSecret)
    );
  },
};

module.exports = config;
