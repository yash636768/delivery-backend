const request = require('supertest');
const app = require('../../src/app');
const { setupTestDB, closeTestDB } = require('../fixtures/db');

describe('Phase 1: Health, Readiness & Middleware Integration', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  describe('GET /api/v1/health', () => {
    it('should return 200 and healthy status', async () => {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('healthy');
      expect(res.body.data).toHaveProperty('uptime');
      expect(res.body.data).toHaveProperty('timestamp');
      expect(res.headers).toHaveProperty('x-request-id');
    });
  });

  describe('GET /api/v1/ready', () => {
    it('should return 200 and ready status when database is connected', async () => {
      const res = await request(app).get('/api/v1/ready');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('ready');
      expect(res.body.data.database).toBe('up');
    });
  });

  describe('Correlation ID Middleware', () => {
    it('should preserve incoming X-Request-ID header', async () => {
      const customId = 'custom-test-trace-id-12345';
      const res = await request(app).get('/api/v1/health').set('X-Request-ID', customId);

      expect(res.status).toBe(200);
      expect(res.headers['x-request-id']).toBe(customId);
    });

    it('should generate a new X-Request-ID if none is provided', async () => {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(200);
      expect(res.headers['x-request-id']).toBeDefined();
      expect(res.headers['x-request-id'].length).toBeGreaterThan(10);
    });
  });

  describe('404 Not Found Handling', () => {
    it('should return 404 with standard error envelope for undefined routes', async () => {
      const res = await request(app).get('/api/v1/does-not-exist');
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.code).toBe('NOT_FOUND');
      expect(res.body.message).toContain('Route GET /api/v1/does-not-exist not found');
    });
  });

  describe('Malformed JSON Handling', () => {
    it('should return 400 with MALFORMED_JSON code when invalid JSON is sent', async () => {
      const res = await request(app)
        .post('/api/v1/health')
        .set('Content-Type', 'application/json')
        .send('{"invalidJson": ...}');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.code).toBe('MALFORMED_JSON');
    });
  });
});
