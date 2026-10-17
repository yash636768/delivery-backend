const request = require('supertest');
const app = require('../../src/app');
const User = require('../../src/modules/users/user.model');
const { setupTestDB, cleanTestDB, closeTestDB } = require('../fixtures/db');
const { ROLES, ACCOUNT_STATUS } = require('../../src/common/constants');

describe('Phase 2: Authentication & Authorization Integration Tests', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  afterEach(async () => {
    await cleanTestDB();
  });

  describe('POST /api/v1/auth/register', () => {
    it('should register a new customer successfully', async () => {
      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'Alice Customer',
        email: 'alice@example.com',
        phone: '+919876543210',
        password: 'Password123!',
        role: 'CUSTOMER',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('alice@example.com');
      expect(res.body.data.user.role).toBe(ROLES.CUSTOMER);
      expect(res.body.data.user.accountStatus).toBe(ACCOUNT_STATUS.ACTIVE);
      expect(res.body.data.user).not.toHaveProperty('passwordHash');
      expect(res.body.data).toHaveProperty('accessToken');
      expect(res.body.data).toHaveProperty('refreshToken');
    });

    it('should reject registration with ADMIN role', async () => {
      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'Malicious Admin',
        email: 'admin@hacker.com',
        phone: '+919999999999',
        password: 'Password123!',
        role: 'ADMIN',
      });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    });

    it('should reject duplicate email registration with 409 Conflict', async () => {
      await request(app).post('/api/v1/auth/register').send({
        name: 'First User',
        email: 'duplicate@example.com',
        phone: '+919111111111',
        password: 'Password123!',
      });

      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'Second User',
        email: 'duplicate@example.com',
        phone: '+919222222222',
        password: 'Password123!',
      });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe('CONFLICT');
    });
  });

  describe('POST /api/v1/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/v1/auth/register').send({
        name: 'Test Login User',
        email: 'login@example.com',
        phone: '+919888877777',
        password: 'Password123!',
      });
    });

    it('should authenticate user with valid credentials', async () => {
      const res = await request(app).post('/api/v1/auth/login').send({
        email: 'login@example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('accessToken');
      expect(res.body.data).toHaveProperty('refreshToken');
      expect(res.body.data.user.email).toBe('login@example.com');
    });

    it('should reject invalid password with 401', async () => {
      const res = await request(app).post('/api/v1/auth/login').send({
        email: 'login@example.com',
        password: 'WrongPassword!',
      });

      expect(res.status).toBe(401);
      expect(res.body.code).toBe('UNAUTHORIZED');
    });

    it('should reject login for suspended accounts with 403 Forbidden', async () => {
      await User.updateOne(
        { email: 'login@example.com' },
        { accountStatus: ACCOUNT_STATUS.SUSPENDED }
      );

      const res = await request(app).post('/api/v1/auth/login').send({
        email: 'login@example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(403);
      expect(res.body.code).toBe('FORBIDDEN');
    });
  });

  describe('Refresh Token Rotation & Reuse Detection', () => {
    it('should rotate refresh token and issue new token pair', async () => {
      const reg = await request(app).post('/api/v1/auth/register').send({
        name: 'Refresh User',
        email: 'refresh@example.com',
        phone: '+919333333333',
        password: 'Password123!',
      });

      const initialRefreshToken = reg.body.data.refreshToken;

      const refreshRes = await request(app).post('/api/v1/auth/refresh').send({
        refreshToken: initialRefreshToken,
      });

      expect(refreshRes.status).toBe(200);
      expect(refreshRes.body.data).toHaveProperty('accessToken');
      expect(refreshRes.body.data).toHaveProperty('refreshToken');
      expect(refreshRes.body.data.refreshToken).not.toBe(initialRefreshToken);

      // Attempting to reuse old refresh token should be detected as reuse!
      const reuseRes = await request(app).post('/api/v1/auth/refresh').send({
        refreshToken: initialRefreshToken,
      });

      expect(reuseRes.status).toBe(403);
      expect(reuseRes.body.message).toContain('reuse detected');
    });
  });

  describe('GET /api/v1/auth/me & PATCH /api/v1/users/me', () => {
    it('should retrieve current user and update profile', async () => {
      const reg = await request(app).post('/api/v1/auth/register').send({
        name: 'Profile User',
        email: 'profile@example.com',
        phone: '+919444444444',
        password: 'Password123!',
      });

      const token = reg.body.data.accessToken;

      const meRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.data.user.name).toBe('Profile User');

      const updateRes = await request(app)
        .patch('/api/v1/users/me')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Profile Updated Name' });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.user.name).toBe('Profile Updated Name');
    });
  });

  describe('Password Reset Workflow', () => {
    it('should generate a reset token and allow password reset', async () => {
      await request(app).post('/api/v1/auth/register').send({
        name: 'Forgot Pass User',
        email: 'forgot@example.com',
        phone: '+919555555555',
        password: 'OldPassword123!',
      });

      const forgotRes = await request(app).post('/api/v1/auth/forgot-password').send({
        email: 'forgot@example.com',
      });

      expect(forgotRes.status).toBe(200);
      expect(forgotRes.body.data).toHaveProperty('resetToken');

      const resetToken = forgotRes.body.data.resetToken;

      const resetRes = await request(app).post('/api/v1/auth/reset-password').send({
        token: resetToken,
        newPassword: 'BrandNewPassword123!',
      });

      expect(resetRes.status).toBe(200);

      // Verify login with new password
      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: 'forgot@example.com',
        password: 'BrandNewPassword123!',
      });

      expect(loginRes.status).toBe(200);
    });
  });
});
