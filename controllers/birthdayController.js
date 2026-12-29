'use strict';

const Birthday = require('../models/Birthday');
const {
  isValidObjectId,
  isValidDateString,
  isValidTimeString,
  isValidTimezone,
  sanitizeText,
} = require('../utils/validators');
const imageService = require('../services/imageService');

// GET /api/birthdays
async function listBirthdays(req, res, next) {
  try {
    const items = await Birthday.find({ userId: req.user._id }).sort({ createdAt: -1 });
    return res.json({
      success: true,
      birthdays: items.map((b) => b.toSafeJSON()),
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/birthdays
async function createBirthday(req, res, next) {
  try {
    const displayName = sanitizeText(req.body.displayName || req.body.name || '', 80);
    const relationship = sanitizeText(req.body.relationship || '', 40);
    const birthDate = String(req.body.birthDate || '').trim();
    const birthTime = req.body.birthTime ? String(req.body.birthTime).trim() : null;
    const timezone = String(req.body.timezone || 'Asia/Colombo').trim();

    if (!displayName) {
      return res.status(400).json({ success: false, message: 'Name is required.' });
    }
    if (!isValidDateString(birthDate)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid date of birth (YYYY-MM-DD).' });
    }
    if (!isValidTimeString(birthTime)) {
      return res.status(400).json({ success: false, message: 'Invalid birth time format.' });
    }
    const safeTz = isValidTimezone(timezone) ? timezone : 'Asia/Colombo';

    const record = await Birthday.create({
      userId: req.user._id, // ALWAYS derived from authenticated session
      displayName,
      relationship,
      birthDate,
      birthTime: birthTime || null,
      timezone: safeTz,
    });

    return res.status(201).json({
      success: true,
      birthday: record.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/birthdays/:id
async function getBirthday(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid birthday ID.' });
    }

    const record = await Birthday.findOne({ _id: id, userId: req.user._id });
    if (!record) {
      return res.status(404).json({ success: false, message: 'Birthday record not found.' });
    }

    return res.json({
      success: true,
      birthday: record.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
}

// PUT /api/birthdays/:id
async function updateBirthday(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid birthday ID.' });
    }

    const record = await Birthday.findOne({ _id: id, userId: req.user._id });
    if (!record) {
      return res.status(404).json({ success: false, message: 'Birthday record not found.' });
    }

    if (req.body.displayName !== undefined || req.body.name !== undefined) {
      const displayName = sanitizeText(req.body.displayName ?? req.body.name, 80);
      if (!displayName) {
        return res.status(400).json({ success: false, message: 'Name cannot be empty.' });
      }
      record.displayName = displayName;
    }

    if (req.body.relationship !== undefined) {
      record.relationship = sanitizeText(req.body.relationship, 40);
    }

    if (req.body.birthDate !== undefined) {
      const birthDate = String(req.body.birthDate).trim();
      if (!isValidDateString(birthDate)) {
        return res.status(400).json({ success: false, message: 'Please provide a valid date of birth.' });
      }
      record.birthDate = birthDate;
    }

    if (req.body.birthTime !== undefined) {
      const birthTime = req.body.birthTime ? String(req.body.birthTime).trim() : null;
      if (!isValidTimeString(birthTime)) {
        return res.status(400).json({ success: false, message: 'Invalid birth time format.' });
      }
      record.birthTime = birthTime;
    }

    if (req.body.timezone !== undefined) {
      const timezone = String(req.body.timezone).trim();
      if (isValidTimezone(timezone)) {
        record.timezone = timezone;
      }
    }

    await record.save();

    return res.json({
      success: true,
      birthday: record.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/birthdays/:id
async function deleteBirthday(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid birthday ID.' });
    }

    const record = await Birthday.findOne({ _id: id, userId: req.user._id }).select(
      '+logoPublicId +backgroundPublicId'
    );
    if (!record) {
      return res.status(404).json({ success: false, message: 'Birthday record not found.' });
    }

    // Remove associated images from Cloudinary cleanly
    await Promise.allSettled([
      imageService.deleteCloudinaryImage(record.logoPublicId),
      imageService.deleteCloudinaryImage(record.backgroundPublicId),
    ]);
    await imageService.deleteBirthdayFolder(req.user._id.toString(), record._id.toString()).catch(() => {});

    await Birthday.deleteOne({ _id: record._id, userId: req.user._id });

    return res.json({
      success: true,
      message: 'Birthday deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
}

// Helper for POST /api/birthdays/:id/logo & /background
function makeUploadHandler(kind) {
  return async function (req, res, next) {
    try {
      const { id } = req.params;
      if (!isValidObjectId(id)) {
        return res.status(400).json({ success: false, message: 'Invalid birthday ID.' });
      }
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({ success: false, message: 'No image file provided.' });
      }

      const record = await Birthday.findOne({ _id: id, userId: req.user._id }).select(
        '+logoPublicId +backgroundPublicId'
      );
      if (!record) {
        return res.status(404).json({ success: false, message: 'Birthday record not found.' });
      }

      const previousPublicId = kind === 'logo' ? record.logoPublicId : record.backgroundPublicId;

      const uploaded = await imageService.uploadBirthdayImage({
        buffer: req.file.buffer,
        userId: req.user._id.toString(),
        birthdayId: record._id.toString(),
        kind,
        previousPublicId,
      });

      if (kind === 'logo') {
        record.logoUrl = uploaded.url;
        record.logoPublicId = uploaded.publicId;
      } else {
        record.backgroundUrl = uploaded.url;
        record.backgroundPublicId = uploaded.publicId;
      }
      await record.save();

      return res.json({
        success: true,
        birthday: record.toSafeJSON(),
      });
    } catch (err) {
      next(err);
    }
  };
}

// Helper for DELETE /api/birthdays/:id/logo & /background
function makeDeleteImageHandler(kind) {
  return async function (req, res, next) {
    try {
      const { id } = req.params;
      if (!isValidObjectId(id)) {
        return res.status(400).json({ success: false, message: 'Invalid birthday ID.' });
      }

      const record = await Birthday.findOne({ _id: id, userId: req.user._id }).select(
        '+logoPublicId +backgroundPublicId'
      );
      if (!record) {
        return res.status(404).json({ success: false, message: 'Birthday record not found.' });
      }

      if (kind === 'logo') {
        await imageService.deleteCloudinaryImage(record.logoPublicId);
        record.logoUrl = null;
        record.logoPublicId = null;
      } else {
        await imageService.deleteCloudinaryImage(record.backgroundPublicId);
        record.backgroundUrl = null;
        record.backgroundPublicId = null;
      }

      await record.save();
      return res.json({
        success: true,
        birthday: record.toSafeJSON(),
      });
    } catch (err) {
      next(err);
    }
  };
}

module.exports = {
  listBirthdays,
  createBirthday,
  getBirthday,
  updateBirthday,
  deleteBirthday,
  uploadLogo: makeUploadHandler('logo'),
  uploadBackground: makeUploadHandler('background'),
  deleteLogo: makeDeleteImageHandler('logo'),
  deleteBackground: makeDeleteImageHandler('background'),
};
