/**
 * middleware/errorHandler.js
 * ─────────────────────────────────────────────────────────────
 * Global Express error handler.
 *
 * Must be registered LAST in server.js:
 *   app.use(errorHandler);
 *
 * Handles:
 *  • Mongoose CastError       → 400 Invalid ID
 *  • Mongoose Duplicate key   → 409 Conflict
 *  • Mongoose Validation      → 422 Unprocessable
 *  • JWT errors               → 401 Unauthorised
 *  • Multer errors            → 400 Bad Request
 *  • Generic errors           → 500 Internal Server Error
 * ─────────────────────────────────────────────────────────────
 */

const logger = require('../services/logger');

/**
 * notFound
 * 404 handler – catches any request that didn't match a route.
 */
const notFound = (req, res, next) => {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

/**
 * errorHandler
 * Central error handling middleware.
 */
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'Internal Server Error';
  let errors = null;

  // ── Mongoose: Bad ObjectId ────────────────────────────────────
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // ── Mongoose: Duplicate key ───────────────────────────────────
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue)[0];
    message = `A record with this ${field} already exists.`;
  }

  // ── Mongoose: Validation errors ───────────────────────────────
  if (err.name === 'ValidationError') {
    statusCode = 422;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  // ── JWT: Errors ───────────────────────────────────────────────
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token.';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired.';
  }

  // ── Multer: File upload errors ────────────────────────────────
  if (err.code === 'LIMIT_FILE_SIZE') {
    statusCode = 400;
    message = 'File too large. Maximum size is 10 MB.';
  }

  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    statusCode = 400;
    message = 'Unexpected file field.';
  }

  // ── Log server errors ─────────────────────────────────────────
  if (statusCode >= 500) {
    logger.error(`[${statusCode}] ${req.method} ${req.originalUrl} – ${err.message}`, {
      stack: err.stack,
    });
  } else {
    logger.warn(`[${statusCode}] ${req.method} ${req.originalUrl} – ${message}`);
  }

  // ── Build response ────────────────────────────────────────────
  const response = {
    success: false,
    message,
    ...(errors ? { errors } : {}),
    // Only include stack trace in development
    ...(process.env.NODE_ENV === 'development' ? { stack: err.stack } : {}),
  };

  res.status(statusCode).json(response);
};

module.exports = { notFound, errorHandler };
