/**
 * routes/authRoutes.js
 * ─────────────────────────────────────────────────────────────
 * Authentication routes with input validation.
 * ─────────────────────────────────────────────────────────────
 */

const express = require('express');
const { body } = require('express-validator');
const { createAdmin, loginAdmin, getMe } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

const router = express.Router();

// ── Validation rules ──────────────────────────────────────────

const signupValidation = [
  body('name')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ max: 100 }).withMessage('Name must be ≤ 100 characters'),

  body('email')
    .trim()
    .isEmail().withMessage('Valid email is required')
    .normalizeEmail(),

  body('password')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one uppercase, one lowercase, and one digit'),

  body('role')
    .optional()
    .isIn(['admin', 'superadmin']).withMessage('Role must be admin or superadmin'),
];

const loginValidation = [
  body('email')
    .trim()
    .isEmail().withMessage('Valid email is required')
    .normalizeEmail(),

  body('password')
    .notEmpty().withMessage('Password is required'),
];

// ── Routes ────────────────────────────────────────────────────

/**
 * @route  POST /api/auth/signup
 * @desc   Create a new admin account
 * @access Public (secure in production with invite token or superadmin guard)
 */
router.post('/signup', signupValidation, createAdmin);

/**
 * @route  POST /api/auth/login
 * @desc   Login and receive JWT token
 * @access Public
 */
router.post('/login', loginValidation, loginAdmin);

/**
 * @route  GET /api/auth/me
 * @desc   Get current admin profile
 * @access Protected
 */
router.get('/me', protect, getMe);

module.exports = router;
