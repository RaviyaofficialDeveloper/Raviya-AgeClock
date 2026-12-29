'use strict';

const multer = require('multer');

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

const storage = multer.memoryStorage();

function fileFilter(req, file, cb) {
  if (!ALLOWED_MIMES.has(file.mimetype)) {
    const err = new Error('Only JPG, JPEG, PNG, and WebP images are allowed.');
    err.statusCode = 400;
    return cb(err, false);
  }
  cb(null, true);
}

const uploadLogo = multer({
  storage,
  fileFilter,
  limits: { fileSize: 4 * 1024 * 1024 }, // 4 MB raw before Sharp optimization
}).single('image');

const uploadBackground = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB raw before Sharp optimization
}).single('image');

module.exports = { uploadLogo, uploadBackground };
