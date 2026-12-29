'use strict';

const bcrypt = require('bcrypt');
const User = require('../models/User');
const env = require('../config/env');
const {
  signAuthToken,
  setAuthCookie,
  clearAuthCookie,
  generateRandomToken,
  hashToken,
} = require('../utils/tokens');
const { isValidEmail, sanitizeText } = require('../utils/validators');
const emailService = require('../services/emailService');

const SALT_ROUNDS = 12;

// POST /api/auth/register
async function register(req, res, next) {
  try {
    const name = sanitizeText(req.body.name || req.body.displayName || '', 80);
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!name) {
      return res.status(400).json({ success: false, message: 'Please enter your name.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters long.' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists. Please sign in instead.',
      });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const verifyToken = generateRandomToken();

    const user = await User.create({
      name,
      email,
      passwordHash,
      isEmailVerified: false,
      welcomeEmailSent: false,
      emailVerifyTokenHash: verifyToken.hash,
      emailVerifyExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    const token = signAuthToken(user._id);
    setAuthCookie(res, token);

    // Send bilingual welcome email asynchronously (no duplicate sends)
    const verifyUrl = `${env.appUrl}/api/auth/verify-email?token=${verifyToken.raw}`;
    if (!user.welcomeEmailSent) {
      emailService
        .sendWelcomeEmail({ to: user.email, name: user.name, verifyUrl })
        .then(async (result) => {
          if (result && result.sent) {
            await User.updateOne({ _id: user._id }, { $set: { welcomeEmailSent: true } }).catch(() => {});
          }
        })
        .catch(() => {});
    }

    return res.status(201).json({
      success: true,
      user: user.toSafeJSON(),
      emailConfigured: emailService.isConfigured(),
      message: 'Account created successfully! Welcome to Raviya AgeClock.',
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/login
async function login(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ success: false, message: 'Please enter both email and password.' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const token = signAuthToken(user._id);
    setAuthCookie(res, token);

    return res.json({
      success: true,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/logout
function logout(req, res) {
  clearAuthCookie(res);
  return res.json({ success: true, message: 'Signed out successfully.' });
}

// GET /api/auth/me
function me(req, res) {
  return res.json({
    success: true,
    user: req.user.toSafeJSON(),
  });
}

// GET /api/auth/verify-email?token=...
async function verifyEmail(req, res, next) {
  try {
    const raw = String(req.query.token || '').trim();
    if (!raw) {
      return res.redirect('/login.html?verified=invalid');
    }

    const hash = hashToken(raw);
    const user = await User.findOne({
      emailVerifyTokenHash: hash,
      emailVerifyExpires: { $gt: new Date() },
    }).select('+emailVerifyTokenHash +emailVerifyExpires');

    if (!user) {
      return res.redirect('/login.html?verified=expired');
    }

    user.isEmailVerified = true;
    user.emailVerifyTokenHash = null;
    user.emailVerifyExpires = null;
    await user.save();

    return res.redirect('/dashboard.html?verified=1');
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/forgot-password
async function forgotPassword(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }

    const user = await User.findOne({ email }).select('+resetPasswordTokenHash +resetPasswordExpires');
    if (user) {
      const token = generateRandomToken();
      user.resetPasswordTokenHash = token.hash;
      user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
      await user.save();

      const resetUrl = `${env.appUrl}/login.html?resetToken=${token.raw}`;
      emailService
        .sendPasswordResetEmail({ to: user.email, name: user.name, resetUrl })
        .catch(() => {});
    }

    // Always return neutral success message to avoid account enumeration
    return res.json({
      success: true,
      emailConfigured: emailService.isConfigured(),
      message: 'If an account matches that email, a password reset link has been sent.',
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/reset-password
async function resetPassword(req, res, next) {
  try {
    const raw = String(req.body.token || '').trim();
    const newPassword = String(req.body.password || '');

    if (!raw) {
      return res.status(400).json({ success: false, message: 'Invalid or missing reset token.' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ success: false, message: 'New password must be at least 8 characters long.' });
    }

    const hash = hashToken(raw);
    const user = await User.findOne({
      resetPasswordTokenHash: hash,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+resetPasswordTokenHash +resetPasswordExpires +passwordHash');

    if (!user) {
      return res.status(400).json({ success: false, message: 'This reset link is invalid or has expired.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpires = null;
    await user.save();

    return res.json({
      success: true,
      message: 'Password has been reset successfully. Please sign in.',
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  login,
  logout,
  me,
  verifyEmail,
  forgotPassword,
  resetPassword,
};
