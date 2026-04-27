/**
 * routes/recommendationRoutes.js
 * ─────────────────────────────────────────────────────────────
 * AI recommendation routes.
 * ─────────────────────────────────────────────────────────────
 */

const express = require('express');
const { body } = require('express-validator');
const { getAIRecommendations } = require('../controllers/recommendationController');

const router = express.Router();

// ── Validation ────────────────────────────────────────────────

const recommendationValidation = [
  body('topic')
    .trim()
    .notEmpty().withMessage('Topic is required')
    .isLength({ max: 200 }).withMessage('Topic must be ≤ 200 characters'),

  body('skillLevel')
    .trim()
    .notEmpty().withMessage('Skill level is required')
    .isIn(['beginner', 'intermediate', 'advanced'])
    .withMessage('skillLevel must be beginner, intermediate, or advanced'),
];

/**
 * @route  POST /api/recommendations
 * @desc   Get AI-powered course recommendations
 * @access Public
 * @body   { topic: string, skillLevel: 'beginner'|'intermediate'|'advanced' }
 */
router.post('/', recommendationValidation, getAIRecommendations);

module.exports = router;
