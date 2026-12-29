'use strict';

const sharp = require('sharp');
const { cloudinary, isConfigured } = require('../config/cloudinary');

/**
 * Optimizes a cropped image buffer via Sharp.
 * - Logos: square up to 512x512, keeps PNG transparency (or WebP alpha).
 * - Backgrounds: landscape up to 1920x1080, compressed WebP for crisp fast loads.
 */
async function processImage(buffer, kind) {
  if (kind === 'logo') {
    const meta = await sharp(buffer).metadata();
    if (meta.hasAlpha) {
      return {
        buffer: await sharp(buffer)
          .rotate()
          .resize(512, 512, { fit: 'cover', position: 'center' })
          .png({ compressionLevel: 8 })
          .toBuffer(),
        format: 'png',
      };
    }
    return {
      buffer: await sharp(buffer)
        .rotate()
        .resize(512, 512, { fit: 'cover', position: 'center' })
        .webp({ quality: 88 })
        .toBuffer(),
      format: 'webp',
    };
  }

  return {
    buffer: await sharp(buffer)
      .rotate()
      .resize(1920, 1080, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer(),
    format: 'webp',
  };
}

function uploadBufferToCloudinary(buffer, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (err, result) => {
      if (err) return reject(err);
      resolve(result);
    });
    stream.end(buffer);
  });
}

async function uploadBirthdayImage({ buffer, userId, birthdayId, kind, previousPublicId }) {
  if (!isConfigured()) {
    const err = new Error(
      'Cloudinary image storage is not configured yet. Please add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to your .env file.'
    );
    err.statusCode = 503;
    throw err;
  }

  const processed = await processImage(buffer, kind);
  const folder = `raviya-ageclock/${userId}/${birthdayId}`;

  const result = await uploadBufferToCloudinary(processed.buffer, {
    folder,
    public_id: kind,
    overwrite: true,
    resource_type: 'image',
    format: processed.format,
    type: 'upload',
  });

  // Clean up old asset if public_id changed
  if (previousPublicId && previousPublicId !== result.public_id) {
    await cloudinary.uploader.destroy(previousPublicId, { resource_type: 'image' }).catch(() => {});
  }

  return {
    url: result.secure_url,
    publicId: result.public_id,
  };
}

async function deleteCloudinaryImage(publicId) {
  if (!publicId || !isConfigured()) return;
  await cloudinary.uploader.destroy(publicId, { resource_type: 'image' }).catch(() => {});
}

async function deleteBirthdayFolder(userId, birthdayId) {
  if (!isConfigured()) return;
  const prefix = `raviya-ageclock/${userId}/${birthdayId}`;
  await cloudinary.api.delete_resources_by_prefix(prefix).catch(() => {});
  await cloudinary.api.delete_folder(prefix).catch(() => {});
}

module.exports = {
  uploadBirthdayImage,
  deleteCloudinaryImage,
  deleteBirthdayFolder,
  isConfigured,
};
