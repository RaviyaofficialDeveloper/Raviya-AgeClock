'use strict';

const bcrypt = require('bcrypt');
const User = require('../models/User');
const Birthday = require('../models/Birthday');
const { sanitizeText } = require('../utils/validators');
const { clearAuthCookie } = require('../utils/tokens');
const imageService = require('../services/imageService');

// GET /api/profile
async function getProfile(req, res, next) {
  try {
    const birthdayCount = await Birthday.countDocuments({ userId: req.user._id });
    return res.json({
      success: true,
      user: req.user.toSafeJSON(),
      birthdayCount,
    });
  } catch (err) {
    next(err);
  }
}

// PUT /api/profile
async function updateProfile(req, res, next) {
  try {
    const name = sanitizeText(req.body.name || '', 80);
    if (!name) {
      return res.status(400).json({ success: false, message: 'Name cannot be empty.' });
    }

    req.user.name = name;
    await req.user.save();

    return res.json({
      success: true,
      user: req.user.toSafeJSON(),
      message: 'Profile updated successfully.',
    });
  } catch (err) {
    next(err);
  }
}

// PUT /api/profile/password
async function changePassword(req, res, next) {
  try {
    const currentPassword = String(req.body.currentPassword || '');
    const newPassword = String(req.body.newPassword || '');

    if (newPassword.length < 8) {
      return res.status(400).json({ success: false, message: 'New password must be at least 8 characters long.' });
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (currentPassword) {
      const ok = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!ok) {
        return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
      }
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();

    return res.json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/profile
async function deleteAccount(req, res, next) {
  try {
    const birthdays = await Birthday.find({ userId: req.user._id }).select(
      '+logoPublicId +backgroundPublicId'
    );

    await Promise.allSettled(
      birthdays.flatMap((b) => [
        imageService.deleteCloudinaryImage(b.logoPublicId),
        imageService.deleteCloudinaryImage(b.backgroundPublicId),
        imageService.deleteBirthdayFolder(req.user._id.toString(), b._id.toString()),
      ])
    );

    await Birthday.deleteMany({ userId: req.user._id });
    await User.deleteOne({ _id: req.user._id });
    clearAuthCookie(res);

    return res.json({
      success: true,
      message: 'Account and all saved birthdays deleted permanently.',
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  deleteAccount,
};
