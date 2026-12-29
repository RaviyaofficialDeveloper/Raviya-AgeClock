'use strict';

const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { requireAuth, requireDB } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');

router.post('/register', authLimiter, requireDB, authController.register);
router.post('/login', authLimiter, requireDB, authController.login);
router.post('/logout', authController.logout);
router.get('/me', requireDB, requireAuth, authController.me);
router.get('/verify-email', requireDB, authController.verifyEmail);
router.post('/forgot-password', authLimiter, requireDB, authController.forgotPassword);
router.post('/reset-password', authLimiter, requireDB, authController.resetPassword);

module.exports = router;
