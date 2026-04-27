/**
 * controllers/recommendationController.js
 * ─────────────────────────────────────────────────────────────
 * Handles AI course recommendations via Gemini (or mock).
 *
 * ENDPOINTS
 *   POST /api/recommendations  → getRecommendations
 * ─────────────────────────────────────────────────────────────
 */

const { validationResult } = require('express-validator');
const { getRecommendations } = require('../services/gemini');
const { getCache, setCache } = require('../config/redis');
const logger = require('../services/logger');

/**
 * getRecommendations
 * POST /api/recommendations
 * Body: { topic: string, skillLevel: string }
 *
 * Returns AI-generated course recommendations.
 * Results are cached in Redis for 30 minutes to reduce API calls.
 */
const getAIRecommendations = async (req, res, next) => {
  try {
    // ── Validate input ────────────────────────────────────────
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(422).json({ success: false, errors: errors.array() });
    }

    const { topic, skillLevel } = req.body;

    // ── Cache key (recommendations are topic + level scoped) ──
    const cacheKey = `recommendations:${topic.toLowerCase()}:${skillLevel.toLowerCase()}`;

    // ── 1. Check cache ────────────────────────────────────────
    const cached = await getCache(cacheKey);
    if (cached) {
      logger.debug(`[Cache HIT] ${cacheKey}`);
      return res.status(200).json({ success: true, ...cached, cached: true });
    }

    // ── 2. Call Gemini service ────────────────────────────────
    const result = await getRecommendations(topic, skillLevel);

    // ── 3. Cache for 30 minutes ───────────────────────────────
    await setCache(cacheKey, result, 1800);

    logger.info(`[Recommendations] Generated for topic="${topic}" level="${skillLevel}" source="${result.source}"`);

    res.status(200).json({ success: true, ...result, cached: false });
  } catch (err) {
    next(err);
  }
};

module.exports = { getAIRecommendations };
