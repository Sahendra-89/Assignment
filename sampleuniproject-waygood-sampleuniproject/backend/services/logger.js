/**
 * services/logger.js
 * ─────────────────────────────────────────────────────────────
 * Centralised Winston logger.
 *
 * • Development  → coloured console output
 * • Production   → JSON structured logs to files
 *   - logs/error.log  (errors only)
 *   - logs/combined.log (all levels)
 *
 * KAFKA LOGGING CONCEPT (future integration)
 * ──────────────────────────────────────────
 * In a distributed system each service would produce log events
 * to a Kafka topic (e.g. `logs`) instead of / in addition to
 * writing to files.  A dedicated log-consumer service would then
 * aggregate them into Elasticsearch / Splunk / CloudWatch.
 *
 * Integration sketch:
 *   const { producer } = require('./kafka');
 *   producer.send({
 *     topic: 'logs',
 *     messages: [{ value: JSON.stringify({ level, message, meta }) }],
 *   });
 *
 * See services/kafka.js for the full Kafka concept implementation.
 * ─────────────────────────────────────────────────────────────
 */

const { createLogger, format, transports } = require('winston');
const path = require('path');
const fs = require('fs');

// Ensure logs directory exists
const logsDir = path.join(__dirname, '..', 'logs');
if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true });

const { combine, timestamp, errors, json, colorize, printf } = format;

// ── Development console format ────────────────────────────────
const devFormat = combine(
  colorize({ all: true }),
  timestamp({ format: 'HH:mm:ss' }),
  errors({ stack: true }),
  printf(({ level, message, timestamp, stack }) =>
    stack
      ? `${timestamp} [${level}]: ${message}\n${stack}`
      : `${timestamp} [${level}]: ${message}`
  )
);

// ── Production JSON format ────────────────────────────────────
const prodFormat = combine(
  timestamp(),
  errors({ stack: true }),
  json()
);

const isProd = process.env.NODE_ENV === 'production';

const logger = createLogger({
  level: isProd ? 'info' : 'debug',
  format: isProd ? prodFormat : devFormat,
  transports: isProd
    ? [
        new transports.File({ filename: path.join(logsDir, 'error.log'),    level: 'error' }),
        new transports.File({ filename: path.join(logsDir, 'combined.log') }),
        new transports.Console(),
      ]
    : [
        new transports.Console(),
      ],
  exceptionHandlers: [
    new transports.File({ filename: path.join(logsDir, 'exceptions.log') }),
  ],
});

module.exports = logger;
