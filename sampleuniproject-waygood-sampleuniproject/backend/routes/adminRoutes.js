/**
 * routes/adminRoutes.js
 * ─────────────────────────────────────────────────────────────
 * Admin-only protected routes.
 * ─────────────────────────────────────────────────────────────
 */

const express = require('express');
const { getDashboard } = require('../controllers/adminController');
const { protect, requireSuperAdmin } = require('../middleware/auth');

const router = express.Router();

// All routes in this file require authentication
router.use(protect);

/**
 * @route  GET /api/admin/dashboard
 * @desc   Get aggregated admin dashboard statistics
 * @access Protected (admin)
 */
router.get('/dashboard', getDashboard);

module.exports = router;
