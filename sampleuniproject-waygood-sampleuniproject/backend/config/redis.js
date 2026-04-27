/**
 * config/redis.js
 * ─────────────────────────────────────────────────────────────
 * Redis client setup using the modern `redis` v4 package.
 *
 * CACHING STRATEGY
 * ────────────────
 * 1. Before any DB query the route handler calls `getCache(key)`.
 * 2. If a value exists it is returned immediately (cache HIT).
 * 3. On cache MISS the DB result is stored via `setCache(key, value)`
 *    with TTL = REDIS_TTL env var (default 1 hour).
 * 4. On Redis connection failure the app degrades gracefully –
 *    every request falls through to MongoDB.
 * ─────────────────────────────────────────────────────────────
 */

const { createClient } = require('redis');
const logger = require('../services/logger');

let client = null;
let isConnected = false;

/**
 * Initialise and connect the Redis client.
 * Called once at server startup so the connection is pooled.
 */
const connectRedis = async () => {
  try {
    client = createClient({
      socket: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
        reconnectStrategy: (retries) => {
          // Exponential back-off capped at 30 s
          return Math.min(retries * 500, 30000);
        },
      },
      // Only attach password if provided
      ...(process.env.REDIS_PASSWORD
        ? { password: process.env.REDIS_PASSWORD }
        : {}),
    });

    client.on('ready', () => {
      isConnected = true;
      logger.info('✅ Redis connected and ready');
    });

    client.on('error', (err) => {
      isConnected = false;
      // Log but don't crash – app still works without caching
      logger.warn(`⚠️  Redis error: ${err.message}`);
    });

    client.on('reconnecting', () => {
      logger.info('🔄 Redis reconnecting…');
    });

    await client.connect();
  } catch (err) {
    logger.warn(`⚠️  Redis unavailable – caching disabled: ${err.message}`);
    isConnected = false;
  }
};

/**
 * getCache
 * @param {string} key
 * @returns {Promise<any|null>} Parsed JSON value or null on miss / error
 */
const getCache = async (key) => {
  if (!isConnected || !client) return null;
  try {
    const data = await client.get(key);
    return data ? JSON.parse(data) : null;
  } catch (err) {
    logger.warn(`Cache GET error for key "${key}": ${err.message}`);
    return null;
  }
};

/**
 * setCache
 * @param {string} key
 * @param {any}    value  – will be JSON-serialised
 * @param {number} [ttl]  – seconds; defaults to REDIS_TTL env (3600)
 */
const setCache = async (key, value, ttl) => {
  if (!isConnected || !client) return;
  const expiry = ttl || parseInt(process.env.REDIS_TTL || '3600', 10);
  try {
    await client.set(key, JSON.stringify(value), { EX: expiry });
    logger.debug(`Cache SET: ${key} (TTL ${expiry}s)`);
  } catch (err) {
    logger.warn(`Cache SET error for key "${key}": ${err.message}`);
  }
};

/**
 * delCache
 * Invalidate one or more cache keys (e.g. after a CSV upload).
 * @param {...string} keys
 */
const delCache = async (...keys) => {
  if (!isConnected || !client) return;
  try {
    await client.del(keys);
    logger.debug(`Cache DEL: ${keys.join(', ')}`);
  } catch (err) {
    logger.warn(`Cache DEL error: ${err.message}`);
  }
};

module.exports = { connectRedis, getCache, setCache, delCache };
