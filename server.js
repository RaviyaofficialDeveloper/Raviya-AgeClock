'use strict';

const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const env = require('./config/env');
const { connectDB, getDBStatus } = require('./config/db');
const emailService = require('./services/emailService');
const imageService = require('./services/imageService');
const { apiLimiter } = require('./middleware/rateLimit');
const { errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const birthdayRoutes = require('./routes/birthdayRoutes');
const profileRoutes = require('./routes/profileRoutes');

const app = express();
const PUBLIC_DIR = path.join(__dirname, 'public');

// Trust proxy behind Vercel / Render / Nginx so secure cookies & rate limits work
if (env.isProd || env.isVercel) {
  app.set('trust proxy', 1);
}

// Security headers with CSP allowing Google Fonts, Luxon/Cropper CDNs & Cloudinary images
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net', 'https://cdnjs.cloudflare.com'],
        styleSrc: [
          "'self'",
          "'unsafe-inline'",
          'https://fonts.googleapis.com',
          'https://cdn.jsdelivr.net',
          'https://cdnjs.cloudflare.com',
        ],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com'],
        connectSrc: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

// Build allowed CORS origins cleanly for production + Vercel previews + local dev
const ALLOWED_ORIGINS = new Set([
  env.appUrl,
  'https://ageclock.cryptoraviya.com',
  'https://age.cryptoraviya.com',
]);
if (process.env.VERCEL_URL) {
  ALLOWED_ORIGINS.add(`https://${process.env.VERCEL_URL}`);
}

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin / server-to-server requests with no Origin header
      if (!origin) return callback(null, true);
      if (!env.isProd && !env.isVercel) return callback(null, true);
      if (ALLOWED_ORIGINS.has(origin) || /\.vercel\.app$/i.test(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);

app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Block direct access to backend internals & secret files
const BLOCKED_PREFIXES = [
  '/config',
  '/models',
  '/controllers',
  '/routes',
  '/middleware',
  '/services',
  '/templates',
  '/utils',
  '/database',
  '/tests',
  '/.env',
  '/package.json',
  '/package-lock.json',
  '/vercel.json',
  '/server.js',
];
app.use((req, res, next) => {
  const lower = req.path.toLowerCase();
  if (BLOCKED_PREFIXES.some((p) => lower === p || lower.startsWith(p + '/'))) {
    return res.status(404).end();
  }
  next();
});

// Rate limit API calls
app.use('/api', apiLimiter);

// Safe health endpoint (exposes boolean status only, NEVER credentials)
app.get('/api/health', async (req, res) => {
  if (env.isMongoConfigured() && !getDBStatus().connected) {
    await connectDB();
  }
  const db = getDBStatus();
  res.json({
    ok: true,
    app: env.appName,
    runtime: env.isVercel ? 'vercel' : 'node',
    services: {
      mongodb: db,
      email: { configured: emailService.isConfigured() },
      cloudinary: { configured: imageService.isConfigured() },
    },
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/birthdays', birthdayRoutes);
app.use('/api/profile', profileRoutes);

// Catch unknown API routes cleanly before static fallback
app.all('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint not found.' });
});

// Static Frontend Assets (Vercel serves public/ directly via CDN; Express serves it locally and as fallback)
if (fs.existsSync(PUBLIC_DIR)) {
  app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));
}

const PUBLIC_PAGES = new Set([
  '/',
  '/index.html',
  '/login.html',
  '/register.html',
  '/dashboard.html',
  '/countdowns.html',
  '/birthday-form.html',
  '/demo.html',
  '/profile.html',
  '/setup.html',
]);

app.get('*', (req, res) => {
  const clean = req.path === '/' ? 'index.html' : req.path.replace(/^\/+/, '');
  const candidate = path.join(PUBLIC_DIR, clean);

  // Guard against path traversal and missing files (never throw ENOENT)
  if (
    candidate.startsWith(PUBLIC_DIR) &&
    (PUBLIC_PAGES.has(req.path) || PUBLIC_PAGES.has('/' + clean)) &&
    fs.existsSync(candidate)
  ) {
    return res.sendFile(candidate);
  }

  const fallback = path.join(PUBLIC_DIR, 'index.html');
  if (fs.existsSync(fallback)) {
    return res.status(404).sendFile(fallback);
  }

  return res.status(404).json({
    success: false,
    message: 'Page not found.',
  });
});

// Global error handler
app.use(errorHandler);

function startServer() {
  app.listen(env.port, () => {
    console.log(`\n🚀 ${env.appName} running at http://localhost:${env.port}`);
    console.log(`   MongoDB configured:    ${env.isMongoConfigured()}`);
    console.log(`   Email SMTP configured: ${emailService.isConfigured()}`);
    console.log(`   Cloudinary configured: ${imageService.isConfigured()}\n`);
  });
  // Connect asynchronously locally so http://localhost:5000 responds immediately
  connectDB();
}

if (require.main === module) {
  startServer();
}

module.exports = app;
