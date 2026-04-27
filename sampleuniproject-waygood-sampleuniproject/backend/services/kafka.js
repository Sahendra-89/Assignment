/**
 * services/kafka.js
 * ─────────────────────────────────────────────────────────────
 * KAFKA CONCEPT – Async Event Streaming
 * ─────────────────────────────────────────────────────────────
 *
 * WHY KAFKA?
 * ──────────
 * Kafka decouples producers (e.g. API server) from consumers
 * (e.g. background workers), enabling:
 *
 *  ① Async CSV course processing
 *     - Admin uploads CSV → produces "course.upload" event
 *     - Worker consumes event, parses & inserts into MongoDB
 *     - Upload API returns 202 Accepted immediately (fast UX)
 *
 *  ② Distributed logging
 *     - Every service produces to "logs" topic
 *     - Central log consumer ships to Elasticsearch / CloudWatch
 *
 *  ③ Audit trail
 *     - Auth events → "auth.events" topic
 *     - Retained for 30 days for compliance
 *
 * TO ENABLE (production):
 * ───────────────────────
 * 1.  npm install kafkajs
 * 2.  Set KAFKA_BROKER, KAFKA_CLIENT_ID, KAFKA_GROUP_ID in .env
 * 3.  Uncomment the real implementation below.
 * 4.  Replace kafkaMock calls with real producer/consumer.
 *
 * TOPICS DESIGN
 * ─────────────
 *  course.upload    – payload: { uploadId, adminId, filePath }
 *  course.processed – payload: { uploadId, insertedCount, errors[] }
 *  auth.events      – payload: { event, adminId, ip, timestamp }
 *  logs             – payload: { level, message, service, timestamp }
 *
 * ─────────────────────────────────────────────────────────────
 */

const logger = require('./logger');

/* ══════════════════════════════════════════════════════════════
   MOCK IMPLEMENTATION (used when KafkaJS is not installed)
   ══════════════════════════════════════════════════════════════ */

const kafkaMock = {
  /**
   * produce
   * Simulates sending a message to a Kafka topic.
   * In production replace with: await producer.send({ topic, messages })
   *
   * @param {string} topic
   * @param {object} payload
   */
  async produce(topic, payload) {
    logger.info(`[Kafka MOCK] → topic: "${topic}" | payload: ${JSON.stringify(payload)}`);
    // Real integration:
    // const { Kafka } = require('kafkajs');
    // const kafka = new Kafka({
    //   clientId: process.env.KAFKA_CLIENT_ID,
    //   brokers: [process.env.KAFKA_BROKER],
    // });
    // const producer = kafka.producer();
    // await producer.connect();
    // await producer.send({
    //   topic,
    //   messages: [{ value: JSON.stringify(payload) }],
    // });
    // await producer.disconnect();
  },

  /**
   * consume
   * Simulates a consumer that processes messages from a topic.
   * In production this would run as a separate Node process / service.
   *
   * @param {string}   topic
   * @param {Function} handler – async fn(message)
   */
  async consume(topic, handler) {
    logger.info(`[Kafka MOCK] ← Listening on topic: "${topic}"`);
    // Real integration:
    // const { Kafka } = require('kafkajs');
    // const kafka = new Kafka({
    //   clientId: process.env.KAFKA_CLIENT_ID,
    //   brokers: [process.env.KAFKA_BROKER],
    // });
    // const consumer = kafka.consumer({ groupId: process.env.KAFKA_GROUP_ID });
    // await consumer.connect();
    // await consumer.subscribe({ topic, fromBeginning: false });
    // await consumer.run({
    //   eachMessage: async ({ topic, partition, message }) => {
    //     const payload = JSON.parse(message.value.toString());
    //     await handler(payload);
    //   },
    // });
  },
};

/* ══════════════════════════════════════════════════════════════
   EXPORTED HELPERS
   ══════════════════════════════════════════════════════════════ */

/**
 * emitCourseUploadEvent
 * Fires after a CSV file is received by the upload API.
 * A background worker would then do the actual DB insertion.
 */
const emitCourseUploadEvent = async (uploadId, adminId, filePath) => {
  await kafkaMock.produce('course.upload', { uploadId, adminId, filePath, timestamp: new Date() });
};

/**
 * emitAuthEvent
 * Fires on login success / failure for audit logging.
 */
const emitAuthEvent = async (event, adminId, ip) => {
  await kafkaMock.produce('auth.events', { event, adminId, ip, timestamp: new Date() });
};

/**
 * startCourseProcessor
 * Background worker concept – would run in a separate container.
 * Receives course.upload events and inserts parsed rows into MongoDB.
 */
const startCourseProcessor = async () => {
  await kafkaMock.consume('course.upload', async (payload) => {
    logger.info(`[Kafka Worker] Processing upload ${payload.uploadId} for admin ${payload.adminId}`);
    // Real logic: parse filePath CSV → insert into MongoDB
    // → emit course.processed event on completion
    await kafkaMock.produce('course.processed', {
      uploadId: payload.uploadId,
      status: 'completed',
      timestamp: new Date(),
    });
  });
};

module.exports = { emitCourseUploadEvent, emitAuthEvent, startCourseProcessor };
