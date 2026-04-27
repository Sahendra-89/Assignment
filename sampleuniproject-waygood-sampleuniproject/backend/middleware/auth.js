/**
 * middleware/auth.js
 * ─────────────────────────────────────────────────────────────
 * JWT authentication middleware for protecting admin routes.
 *
 * USAGE
 * ─────
 * router.get('/dashboard', protect, dashboardController);
 *
 * HOW IT WORKS
 * ────────────
 * 1. Reads the Authorization header: "Bearer <token>"
 * 2. Verifies the JWT signature with JWT_SECRET
 * 3. Fetches the admin from DB (ensures account still exists / active)
 * 4. Attaches admin document to req.admin and calls next()
 *
 * ERRORS returned as JSON:
 *   401 – Missing / malformed token
 *   401 – Invalid / expired token
 *   401 – Admin no longer exists or is inactive
 * ─────────────────────────────────────────────────────────────
 */

const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const logger = require('../services/logger');

/**
 * protect
 * Core authentication middleware – every protected route uses this.
 */
const protect = async (req, res, next) => {
  try {
    // ── 1. Extract token ──────────────────────────────────────
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. No token provided.',
      });
    }

    const token = authHeader.split(' ')[1];

    // ── 2. Verify token ───────────────────────────────────────
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      const message =
        err.name === 'TokenExpiredError'
          ? 'Token has expired. Please log in again.'
          : 'Invalid token. Please log in again.';

      return res.status(401).json({ success: false, message });
    }

    // ── 3. Confirm admin still exists and is active ───────────
    const admin = await Admin.findById(decoded.id).select('-password');

    if (!admin || !admin.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Admin account not found or has been deactivated.',
      });
    }

    // ── 4. Attach admin to request object ─────────────────────
    req.admin = admin;
    logger.debug(`[auth] Admin "${admin.email}" authenticated`);
    next();
  } catch (err) {
    logger.error(`[auth] Unexpected error: ${err.message}`);
    res.status(500).json({ success: false, message: 'Authentication error.' });
  }
};

/**
 * requireSuperAdmin
 * Optional second layer – only superadmins can call these routes.
 * Must be chained AFTER protect:
 *   router.delete('/admin/:id', protect, requireSuperAdmin, deleteAdmin);
 */
const requireSuperAdmin = (req, res, next) => {
  if (req.admin?.role !== 'superadmin') {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: superadmin access required.',
    });
  }
  next();
};

module.exports = { protect, requireSuperAdmin };
