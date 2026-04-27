/**
 * services/gemini.js
 * ─────────────────────────────────────────────────────────────
 * Gemini AI recommendation service.
 *
 * LIVE vs MOCK
 * ────────────
 * • Set GEMINI_MOCK=false and GEMINI_API_KEY=<your-key> in .env
 *   to use the real Gemini 1.5 Flash model.
 * • Default is GEMINI_MOCK=true which returns deterministic
 *   simulated responses so the app works without an API key.
 *
 * REAL INTEGRATION STEPS (when GEMINI_MOCK=false)
 * ─────────────────────────────────────────────────
 * 1. npm install @google/generative-ai  (already in package.json)
 * 2. Set GEMINI_API_KEY in .env
 * 3. The real call is already implemented in getRealRecommendations()
 * ─────────────────────────────────────────────────────────────
 */

const logger = require('./logger');

// ── Mock course data bank ─────────────────────────────────────
const MOCK_COURSE_BANK = {
  beginner: [
    { title: 'Introduction to Programming with Python', provider: 'MIT OpenCourseWare', duration: '6 weeks', level: 'Beginner', matchScore: 95, rationale: 'Perfect entry point with no prerequisites, emphasises practical projects.' },
    { title: 'CS50: Introduction to Computer Science', provider: 'Harvard / edX', duration: '12 weeks', level: 'Beginner', matchScore: 92, rationale: 'World-renowned course covering fundamentals across multiple languages.' },
    { title: 'Web Development Fundamentals', provider: 'The Odin Project', duration: '4 months', level: 'Beginner', matchScore: 88, rationale: 'Comprehensive free curriculum from HTML basics to full-stack JavaScript.' },
  ],
  intermediate: [
    { title: 'Data Structures & Algorithms', provider: 'Stanford Online', duration: '10 weeks', level: 'Intermediate', matchScore: 94, rationale: 'Essential for technical interviews and writing efficient code.' },
    { title: 'Machine Learning Specialisation', provider: 'Andrew Ng / Coursera', duration: '3 months', level: 'Intermediate', matchScore: 91, rationale: 'Covers ML theory and practical implementation with Python & TensorFlow.' },
    { title: 'Full-Stack Web Development', provider: 'App Academy Open', duration: '6 months', level: 'Intermediate', matchScore: 87, rationale: 'Covers React, Node.js, PostgreSQL – highly job-relevant.' },
  ],
  advanced: [
    { title: 'Deep Learning Specialisation', provider: 'deeplearning.ai / Coursera', duration: '5 months', level: 'Advanced', matchScore: 96, rationale: 'Covers CNNs, RNNs, Transformers – state-of-the-art neural architectures.' },
    { title: 'Distributed Systems', provider: 'MIT 6.824', duration: '14 weeks', level: 'Advanced', matchScore: 93, rationale: 'Hands-on labs with Raft consensus, MapReduce, and distributed transactions.' },
    { title: 'Cloud Architecture with AWS', provider: 'AWS Training', duration: '3 months', level: 'Advanced', matchScore: 89, rationale: 'Comprehensive coverage of scalable, resilient cloud-native architectures.' },
  ],
};

/**
 * getMockRecommendations
 * Returns simulated AI recommendations based on topic & skillLevel.
 *
 * @param {string} topic      – e.g. "machine learning"
 * @param {string} skillLevel – "beginner" | "intermediate" | "advanced"
 * @returns {object}
 */
const getMockRecommendations = (topic, skillLevel) => {
  const level = skillLevel?.toLowerCase() || 'beginner';
  const validLevel = ['beginner', 'intermediate', 'advanced'].includes(level) ? level : 'beginner';
  const courses = MOCK_COURSE_BANK[validLevel];

  // Adjust rationale to mention the requested topic
  const topicAware = courses.map((c) => ({
    ...c,
    rationale: `[Topic: ${topic}] ${c.rationale}`,
  }));

  return {
    topic,
    skillLevel: validLevel,
    totalRecommendations: topicAware.length,
    recommendations: topicAware,
    source: 'mock',
    note: 'Set GEMINI_MOCK=false and provide GEMINI_API_KEY to use real Gemini AI.',
    generatedAt: new Date().toISOString(),
  };
};

/**
 * getRealRecommendations  ← REAL GEMINI INTEGRATION
 * Calls the Gemini 1.5 Flash model for genuine AI recommendations.
 *
 * @param {string} topic
 * @param {string} skillLevel
 * @returns {Promise<object>}
 */
const getRealRecommendations = async (topic, skillLevel) => {
  // ── Step 1: Import the SDK (installed as @google/generative-ai) ──
  const { GoogleGenerativeAI } = require('@google/generative-ai');
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

  // ── Step 2: Choose model ──────────────────────────────────────────
  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

  // ── Step 3: Build prompt ──────────────────────────────────────────
  const prompt = `
You are an expert educational advisor. Recommend 3 online courses for someone interested in "${topic}" at the "${skillLevel}" level.

Return ONLY valid JSON (no markdown) in this exact structure:
{
  "recommendations": [
    {
      "title": "Course Title",
      "provider": "Course Provider",
      "duration": "X weeks",
      "level": "Beginner|Intermediate|Advanced",
      "matchScore": 85,
      "rationale": "Why this course fits the user's needs."
    }
  ]
}
`;

  // ── Step 4: Call API ──────────────────────────────────────────────
  const result = await model.generateContent(prompt);
  const text = result.response.text();

  // ── Step 5: Parse JSON response ───────────────────────────────────
  const parsed = JSON.parse(text);

  return {
    topic,
    skillLevel,
    totalRecommendations: parsed.recommendations.length,
    recommendations: parsed.recommendations,
    source: 'gemini-1.5-flash',
    generatedAt: new Date().toISOString(),
  };
};

/**
 * getRecommendations  ← PUBLIC ENTRY POINT
 * Routes to mock or real implementation based on env config.
 *
 * @param {string} topic
 * @param {string} skillLevel
 * @returns {Promise<object>}
 */
const getRecommendations = async (topic, skillLevel) => {
  const useMock = process.env.GEMINI_MOCK !== 'false'; // default: mock

  if (useMock) {
    logger.info(`[Gemini MOCK] Recommendations for topic="${topic}" level="${skillLevel}"`);
    return getMockRecommendations(topic, skillLevel);
  }

  try {
    logger.info(`[Gemini REAL] Querying Gemini for topic="${topic}" level="${skillLevel}"`);
    return await getRealRecommendations(topic, skillLevel);
  } catch (err) {
    // Graceful fallback to mock if API call fails
    logger.warn(`[Gemini] API call failed, falling back to mock: ${err.message}`);
    return { ...getMockRecommendations(topic, skillLevel), source: 'mock-fallback' };
  }
};

module.exports = { getRecommendations };
