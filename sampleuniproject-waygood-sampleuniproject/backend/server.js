/**
 * server.js
 * ─────────────────────────────────────────────────────────────
 * Course Compass Backend – Express entry point.
 *
 * Startup sequence:
 *  1. Load env vars
 *  2. Connect MongoDB
 *  3. Connect Redis (non-blocking)
 *  4. Configure Express middleware
 *  5. Mount routes
 *  6. Register error handlers
 *  7. Start HTTP server
 * ─────────────────────────────────────────────────────────────
 */

// ── 1. Environment variables (must be first) ──────────────────
require('dotenv').config();

const express = require('express');
const cors    = require('cors');
const helmet  = require('helmet');
const morgan  = require('morgan');
const rateLimit = require('express-rate-limit');
const path    = require('path');

// ── Internal modules ──────────────────────────────────────────
const connectDB         = require('./config/db');
const { connectRedis }  = require('./config/redis');
const logger            = require('./services/logger');
const { notFound, errorHandler } = require('./middleware/errorHandler');

// ── Route modules ─────────────────────────────────────────────
const authRoutes           = require('./routes/authRoutes');
const courseRoutes         = require('./routes/courseRoutes');
const recommendationRoutes = require('./routes/recommendationRoutes');
const adminRoutes          = require('./routes/adminRoutes');

// ── 2 & 3. Connect databases ──────────────────────────────────
(async () => {
  await connectDB();
  await connectRedis(); // Redis failure is non-fatal (graceful degradation)
})();

// ── 4. Create Express app ─────────────────────────────────────
const app = express();

// ── Security headers (Helmet) ─────────────────────────────────
app.use(helmet());

// ── CORS ──────────────────────────────────────────────────────
// Allow requests from the Next.js frontend in dev & prod
const corsOptions = {
  origin: [
    process.env.FRONTEND_URL || 'http://localhost:9002',
    'http://localhost:3000',
  ],
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
};
app.use(cors(corsOptions));
app.options('*', cors(corsOptions)); // Handle pre-flight requests

// ── Request logging ───────────────────────────────────────────
app.use(
  morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev', {
    stream: { write: (msg) => logger.info(msg.trim()) },
  })
);

// ── Body parsers ──────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// ── Rate limiting ─────────────────────────────────────────────
// General API rate limit
const apiLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10), // 15 min
  max:      parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
  standardHeaders: true,
  legacyHeaders:   false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});

// Stricter limit for auth endpoints (prevent brute-force)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 20,
  message: { success: false, message: 'Too many auth attempts. Please try again in 15 minutes.' },
});

app.use('/api', apiLimiter);
app.use('/api/auth', authLimiter);

// ── Health check ──────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'healthy',
    service: 'course-compass-backend',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  });
});

// ── 5. Mount routes ───────────────────────────────────────────
app.use('/api/auth',            authRoutes);
app.use('/api/courses',         courseRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/admin',           adminRoutes);

// ── Root welcome ──────────────────────────────────────────────
app.get('/', (_req, res) => {
  res.json({
    message: '🎓 Course Compass API',
    version: '1.0.0',
    docs: 'See /api-docs for Postman collection',
    endpoints: {
      auth:            '/api/auth',
      courses:         '/api/courses',
      recommendations: '/api/recommendations',
      admin:           '/api/admin',
      health:          '/health',
    },
  });
});

// ── 6. Error handling ─────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

// ── 7. Start server ───────────────────────────────────────────
const PORT = parseInt(process.env.PORT || '5000', 10);

const server = app.listen(PORT, () => {
  logger.info(`🚀 Server running on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
});

// ── Graceful shutdown ─────────────────────────────────────────
// Ensures in-flight requests complete before process exits.
// PM2 / Docker will restart the process after SIGTERM.
const gracefulShutdown = (signal) => {
  logger.info(`\n${signal} received. Shutting down gracefully…`);
  server.close(() => {
    logger.info('HTTP server closed.');
    process.exit(0);
  });

  // Force exit after 10 s if server hasn't closed
  setTimeout(() => {
    logger.error('Graceful shutdown timed out. Forcing exit.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT',  () => gracefulShutdown('SIGINT'));

// ── Unhandled promise rejections ──────────────────────────────
process.on('unhandledRejection', (err) => {
  logger.error(`Unhandled Rejection: ${err.message}`);
  // Let PM2 / Docker handle restart
  process.exit(1);
});

module.exports = app; // Exported for Jest testing
