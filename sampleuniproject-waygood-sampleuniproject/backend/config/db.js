/**
 * config/db.js
 * ─────────────────────────────────────────────────────────────
 * MongoDB connection using Mongoose.
 * Centralised here so every import gets the same connection.
 * ─────────────────────────────────────────────────────────────
 */

const mongoose = require('mongoose');
const logger = require('../services/logger');

/**
 * connectDB
 * Attempts to connect to MongoDB using the MONGO_URI env var.
 * Exits the process with code 1 on hard failure (fail-fast pattern).
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      // These options suppress deprecation warnings in Mongoose 7+
      // and are already the defaults in Mongoose 8+, but kept for clarity.
    });

    logger.info(`✅ MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    logger.error(`❌ MongoDB connection failed: ${error.message}`);
    // Exit process so Docker / PM2 can restart cleanly
    process.exit(1);
  }
};

// Re-emit Mongoose connection events to our logger
mongoose.connection.on('disconnected', () => {
  logger.warn('⚠️  MongoDB disconnected – attempting reconnect…');
});

mongoose.connection.on('reconnected', () => {
  logger.info('✅ MongoDB reconnected');
});

module.exports = connectDB;
