/**
 * controllers/adminController.js
 * ─────────────────────────────────────────────────────────────
 * Admin-only dashboard and management endpoints.
 *
 * ENDPOINTS (all protected by `protect` middleware)
 *   GET /api/admin/dashboard  → getDashboard
 * ─────────────────────────────────────────────────────────────
 */

const Course = require('../models/Course');
const Admin  = require('../models/Admin');
const logger = require('../services/logger');
const { getCache, setCache } = require('../config/redis');

/**
 * getDashboard
 * GET /api/admin/dashboard  (protected)
 *
 * Aggregates key metrics for the admin UI:
 *  • Total courses in DB
 *  • Breakdown by course level
 *  • Category distribution (top 10)
 *  • Total admins
 *  • Admin's last login
 */
const getDashboard = async (req, res, next) => {
  try {
    const cacheKey = 'admin:dashboard';

    // ── Check cache (30-second TTL – fresh-ish but not stale) ─
    const cached = await getCache(cacheKey);
    if (cached) {
      return res.status(200).json({ success: true, data: cached, cached: true });
    }

    // ── Aggregate stats ───────────────────────────────────────
    const [
      totalCourses,
      coursesByLevel,
      coursesByCategory,
      totalAdmins,
    ] = await Promise.all([
      Course.countDocuments(),

      Course.aggregate([
        { $group: { _id: '$courseLevel', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),

      Course.aggregate([
        { $match: { category: { $exists: true, $ne: '' } } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),

      Admin.countDocuments(),
    ]);

    const data = {
      totalCourses,
      totalAdmins,
      coursesByLevel: coursesByLevel.map((x) => ({ level: x._id, count: x.count })),
      topCategories:  coursesByCategory.map((x) => ({ category: x._id, count: x.count })),
      loggedInAdmin: {
        name:      req.admin.name,
        email:     req.admin.email,
        role:      req.admin.role,
        lastLogin: req.admin.lastLogin,
      },
      generatedAt: new Date().toISOString(),
    };

    await setCache(cacheKey, data, 30); // 30-second TTL
    logger.info(`[Dashboard] Stats fetched by ${req.admin.email}`);

    res.status(200).json({ success: true, data, cached: false });
  } catch (err) {
    next(err);
  }
};

module.exports = { getDashboard };
