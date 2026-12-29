'use strict';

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

// Trust proxy when deployed behind Render / Vercel / Nginx for secure cookies
if (env.isProd) {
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

app.use(
  cors({
    origin: env.isProd ? [env.appUrl] : true,
    credentials: true,
  })
);

app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Block accidental direct access to backend internals & secrets
const BLOCKED_PREFIXES = ['/config', '/models', '/controllers', '/routes', '/middleware', '/services', '/templates', '/utils', '/database', '/.env', '/package.json', '/package-lock.json', '/server.js'];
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
app.get('/api/health', (req, res) => {
  const db = getDBStatus();
  res.json({
    ok: true,
    app: env.appName,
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

// Static Frontend Assets (explicitly serve only public frontend directories + root HTML)
app.use('/css', express.static(path.join(__dirname, 'css')));
app.use('/js', express.static(path.join(__dirname, 'js')));
app.use('/assets', express.static(path.join(__dirname, 'assets')));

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

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ success: false, message: 'API endpoint not found.' });
  }
  const clean = req.path === '/' ? '/index.html' : req.path;
  if (PUBLIC_PAGES.has(req.path) || PUBLIC_PAGES.has(clean)) {
    return res.sendFile(path.join(__dirname, clean));
  }
  return res.status(404).sendFile(path.join(__dirname, 'index.html'));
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
  // Connect asynchronously so http://localhost:5000 responds immediately
  connectDB();
}

if (require.main === module) {
  startServer();
}

module.exports = app;
