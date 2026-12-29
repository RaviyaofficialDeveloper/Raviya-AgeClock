'use strict';

const mongoose = require('mongoose');

const birthdaySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    displayName: {
      type: String,
      required: [true, 'Name is required.'],
      trim: true,
      minlength: [1, 'Name cannot be empty.'],
      maxlength: [80, 'Name must be 80 characters or fewer.'],
    },
    relationship: {
      type: String,
      trim: true,
      maxlength: [40, 'Relationship must be 40 characters or fewer.'],
      default: '',
    },
    birthDate: {
      type: String, // YYYY-MM-DD (preserves exact calendar date without TZ shift)
      required: [true, 'Date of birth is required.'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be in YYYY-MM-DD format.'],
    },
    birthTime: {
      type: String, // Optional HH:mm or HH:mm:ss
      default: null,
      validate: {
        validator: (v) => v === null || v === '' || /^\d{2}:\d{2}(:\d{2})?$/.test(v),
        message: 'Birth time must be in HH:mm format.',
      },
    },
    timezone: {
      type: String,
      default: 'Asia/Colombo',
      trim: true,
      maxlength: 64,
    },
    logoUrl: {
      type: String,
      default: null,
    },
    logoPublicId: {
      type: String,
      default: null,
      select: false,
    },
    backgroundUrl: {
      type: String,
      default: null,
    },
    backgroundPublicId: {
      type: String,
      default: null,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

birthdaySchema.index({ userId: 1, createdAt: -1 });

birthdaySchema.methods.toSafeJSON = function () {
  return {
    id: this._id.toString(),
    displayName: this.displayName,
    relationship: this.relationship || '',
    birthDate: this.birthDate,
    birthTime: this.birthTime || null,
    timezone: this.timezone || 'Asia/Colombo',
    logoUrl: this.logoUrl || null,
    backgroundUrl: this.backgroundUrl || null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = mongoose.model('Birthday', birthdaySchema);
