/**
 * routes/courseRoutes.js
 * ─────────────────────────────────────────────────────────────
 * Course management routes.
 * ─────────────────────────────────────────────────────────────
 */

const express = require('express');
const { getCourses, uploadCourses, getCourseById } = require('../controllers/courseController');
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

/**
 * @route  GET /api/courses
 * @desc   Search and list courses (Redis cached)
 * @access Public
 * @query  search, category, level, page, limit, sortBy, order
 */
router.get('/', getCourses);

/**
 * @route  POST /api/courses/upload
 * @desc   Upload a CSV file to bulk-insert/update courses
 * @access Protected (admin only)
 * @body   multipart/form-data: file (CSV)
 *
 * NOTE: Route must be defined before /:id to avoid `upload` being matched as an ID
 */
router.post('/upload', protect, upload.single('file'), uploadCourses);

/**
 * @route  GET /api/courses/:id
 * @desc   Get a single course by MongoDB _id (Redis cached)
 * @access Public
 */
router.get('/:id', getCourseById);

module.exports = router;
