/**
 * controllers/authController.js
 * ─────────────────────────────────────────────────────────────
 * Handles admin signup, login, and profile retrieval.
 *
 * ENDPOINTS
 *   POST /api/auth/signup   → createAdmin
 *   POST /api/auth/login    → loginAdmin
 *   GET  /api/auth/me       → getMe   (protected)
 * ─────────────────────────────────────────────────────────────
 */

const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const Admin = require('../models/Admin');
const logger = require('../services/logger');
const { emitAuthEvent } = require('../services/kafka');

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000; // 15 minutes

// ── Helper: sign JWT ──────────────────────────────────────────
const signToken = (id, role) =>
  jwt.sign({ id, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

// ── Helper: send token response ────────────────────────────────
const sendTokenResponse = (admin, statusCode, res) => {
  const token = signToken(admin._id, admin.role);

  res.status(statusCode).json({
    success: true,
    token,
    admin: {
      id: admin._id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
    },
  });
};

/**
 * createAdmin
 * POST /api/auth/signup
 * Creates a new admin account. In production, protect this route
 * with requireSuperAdmin or an invite-token system.
 */
const createAdmin = async (req, res, next) => {
  try {
    // ── Validate request body ─────────────────────────────────
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(422).json({ success: false, errors: errors.array() });
    }

    const { name, email, password, role } = req.body;

    // ── Check for duplicate email ─────────────────────────────
    const existing = await Admin.findOne({ email });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An admin with this email already exists.',
      });
    }

    // ── Create admin (password hashed in pre-save hook) ───────
    const admin = await Admin.create({ name, email, password, role });

    logger.info(`[Auth] New admin created: ${email}`);
    await emitAuthEvent('SIGNUP', admin._id, req.ip);

    sendTokenResponse(admin, 201, res);
  } catch (err) {
    next(err);
  }
};

/**
 * loginAdmin
 * POST /api/auth/login
 * Authenticates admin credentials and returns a JWT.
 */
const loginAdmin = async (req, res, next) => {
  try {
    // ── Validate request body ─────────────────────────────────
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(422).json({ success: false, errors: errors.array() });
    }

    const { email, password } = req.body;

    // ── Find admin (include password for comparison) ──────────
    const admin = await Admin.findOne({ email }).select(
      '+password +failedLoginAttempts +lockedUntil'
    );

    if (!admin) {
      // Generic message to prevent user enumeration
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    // ── Check account lock ────────────────────────────────────
    if (admin.isLocked()) {
      const remainingMs = admin.lockedUntil - Date.now();
      const remainingMin = Math.ceil(remainingMs / 60000);
      return res.status(423).json({
        success: false,
        message: `Account temporarily locked. Try again in ${remainingMin} minute(s).`,
      });
    }

    // ── Verify password ───────────────────────────────────────
    const isMatch = await admin.comparePassword(password);

    if (!isMatch) {
      // Increment failed attempts
      admin.failedLoginAttempts += 1;

      if (admin.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
        admin.lockedUntil = new Date(Date.now() + LOCK_DURATION_MS);
        admin.failedLoginAttempts = 0;
        logger.warn(`[Auth] Account locked after ${MAX_FAILED_ATTEMPTS} failed attempts: ${email}`);
      }

      await admin.save();
      await emitAuthEvent('LOGIN_FAILED', admin._id, req.ip);

      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    // ── Reset failed attempts on success ──────────────────────
    admin.failedLoginAttempts = 0;
    admin.lockedUntil = null;
    admin.lastLogin = new Date();
    await admin.save();

    logger.info(`[Auth] Admin logged in: ${email}`);
    await emitAuthEvent('LOGIN_SUCCESS', admin._id, req.ip);

    sendTokenResponse(admin, 200, res);
  } catch (err) {
    next(err);
  }
};

/**
 * getMe
 * GET /api/auth/me  (protected)
 * Returns the currently authenticated admin's profile.
 */
const getMe = async (req, res) => {
  res.status(200).json({
    success: true,
    admin: req.admin,
  });
};

module.exports = { createAdmin, loginAdmin, getMe };
