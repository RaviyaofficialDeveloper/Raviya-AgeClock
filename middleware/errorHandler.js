'use strict';

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  // Multer errors
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      success: false,
      message: 'The uploaded image is too large. Please choose a smaller image.',
    });
  }

  // Mongoose duplicate key
  if (err && err.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'An account with this email address already exists.',
    });
  }

  // Mongoose validation error
  if (err && err.name === 'ValidationError') {
    const firstMsg = Object.values(err.errors || {})[0]?.message || 'Invalid input data.';
    return res.status(400).json({
      success: false,
      message: firstMsg,
    });
  }

  const status = err.statusCode || err.status || 500;
  const message = status >= 500 ? 'Internal server error. Please try again.' : err.message;

  if (status >= 500) {
    console.error('[Server Error]', err.message);
  }

  return res.status(status).json({
    success: false,
    message,
  });
}

module.exports = { errorHandler };
