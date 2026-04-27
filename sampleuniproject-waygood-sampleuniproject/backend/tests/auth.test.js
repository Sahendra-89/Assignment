/**
 * tests/auth.test.js
 * ─────────────────────────────────────────────────────────────
 * Jest integration tests for the Auth API.
 *
 * Run:  npm test
 * Requires: MongoDB running at MONGO_URI (or use jest --env=node)
 * ─────────────────────────────────────────────────────────────
 */

require('dotenv').config({ path: '.env' });
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../server');
const Admin = require('../models/Admin');

// ── Test admin credentials ────────────────────────────────────
const testAdmin = {
  name: 'Test Admin',
  email: `test_${Date.now()}@example.com`,
  password: 'TestPass123',
};

let authToken;

// ── Setup: connect DB ─────────────────────────────────────────
beforeAll(async () => {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/course_compass_test');
  }
});

// ── Teardown: remove test admin, close DB ─────────────────────
afterAll(async () => {
  await Admin.deleteOne({ email: testAdmin.email });
  await mongoose.connection.close();
});

// ─────────────────────────────────────────────────────────────
// AUTH TESTS
// ─────────────────────────────────────────────────────────────

describe('POST /api/auth/signup', () => {
  it('should create a new admin and return a token', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send(testAdmin)
      .expect('Content-Type', /json/);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeDefined();
    expect(res.body.admin.email).toBe(testAdmin.email);
    expect(res.body.admin.password).toBeUndefined(); // never returned
  });

  it('should return 409 for duplicate email', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send(testAdmin);

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('should return 422 for weak password', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ ...testAdmin, email: 'other@example.com', password: 'weak' });

    expect(res.status).toBe(422);
  });
});

describe('POST /api/auth/login', () => {
  it('should login with valid credentials and return token', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: testAdmin.email, password: testAdmin.password });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeDefined();

    authToken = res.body.token; // save for subsequent tests
  });

  it('should return 401 for wrong password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: testAdmin.email, password: 'WrongPass999' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('should return 401 for non-existent email', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@nowhere.com', password: 'Password123' });

    expect(res.status).toBe(401);
  });
});

describe('GET /api/auth/me', () => {
  it('should return admin profile with valid token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.admin.email).toBe(testAdmin.email);
  });

  it('should return 401 without token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('should return 401 with malformed token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer this.is.not.valid');
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────
// HEALTH CHECK
// ─────────────────────────────────────────────────────────────

describe('GET /health', () => {
  it('should return healthy status', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('healthy');
  });
});

// ─────────────────────────────────────────────────────────────
// RECOMMENDATIONS
// ─────────────────────────────────────────────────────────────

describe('POST /api/recommendations', () => {
  it('should return AI recommendations (mock)', async () => {
    const res = await request(app)
      .post('/api/recommendations')
      .send({ topic: 'machine learning', skillLevel: 'beginner' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.recommendations)).toBe(true);
    expect(res.body.recommendations.length).toBeGreaterThan(0);
  });

  it('should return 422 for missing topic', async () => {
    const res = await request(app)
      .post('/api/recommendations')
      .send({ skillLevel: 'beginner' });
    expect(res.status).toBe(422);
  });

  it('should return 422 for invalid skillLevel', async () => {
    const res = await request(app)
      .post('/api/recommendations')
      .send({ topic: 'Python', skillLevel: 'expert' }); // invalid
    expect(res.status).toBe(422);
  });
});
