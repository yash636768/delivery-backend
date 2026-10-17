const request = require('supertest');
const app = require('../../src/app');
const User = require('../../src/modules/users/user.model');
const Rider = require('../../src/modules/riders/rider.model');
const RiderLocationHistory = require('../../src/modules/riders/riderLocationHistory.model');
const { setupTestDB, cleanTestDB, closeTestDB } = require('../fixtures/db');
const { ROLES } = require('../../src/common/constants');

describe('Phase 4: Rider Management Integration Tests', () => {
  let riderToken;
  let adminToken;

  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  beforeEach(async () => {
    // 1. Create a rider user
    const riderUserRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Rider Dave',
      email: 'dave.rider@example.com',
      phone: '+919988776655',
      password: 'Password123!',
      role: 'RIDER',
    });
    riderToken = riderUserRes.body.data.accessToken;

    // 2. Create an admin user directly
    const adminUser = await User.create({
      name: 'Super Admin',
      email: 'admin.riders@example.com',
      phone: '+919999988888',
      passwordHash: 'dummy-hash',
      role: ROLES.ADMIN,
      accountStatus: 'ACTIVE',
    });
    const { generateAccessToken } = require('../../src/common/utils/token');
    adminToken = generateAccessToken(adminUser);
  });

  afterEach(async () => {
    await cleanTestDB();
  });

  describe('Rider Onboarding & Verification Lifecycle', () => {
    it('should register rider vehicle and require admin approval before going online', async () => {
      // 1. Register rider profile
      const regRes = await request(app)
        .post('/api/v1/riders/register')
        .set('Authorization', `Bearer ${riderToken}`)
        .send({
          vehicleType: 'MOTORCYCLE',
          vehicleRegistration: 'DL-01-AB-1234',
          licenseNumber: 'DL1420110012345',
        });

      expect(regRes.status).toBe(201);
      expect(regRes.body.data.rider.verificationStatus).toBe('PENDING');
      expect(regRes.body.data.rider.availabilityStatus).toBe('OFFLINE');

      const riderId = regRes.body.data.rider._id;

      // 2. Attempt to go ONLINE while PENDING -> should be rejected with 403 Forbidden
      const onlineAttemptRes = await request(app)
        .patch('/api/v1/riders/me/availability')
        .set('Authorization', `Bearer ${riderToken}`)
        .send({ availabilityStatus: 'ONLINE' });

      expect(onlineAttemptRes.status).toBe(403);
      expect(onlineAttemptRes.body.message).toContain(
        'An administrator must approve your account first'
      );

      // 3. Admin approves rider
      const approvalRes = await request(app)
        .patch(`/api/v1/riders/admin/riders/${riderId}/verification`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ verificationStatus: 'APPROVED' });

      expect(approvalRes.status).toBe(200);
      expect(approvalRes.body.data.rider.verificationStatus).toBe('APPROVED');

      // 4. Now rider can successfully go ONLINE
      const onlineSuccessRes = await request(app)
        .patch('/api/v1/riders/me/availability')
        .set('Authorization', `Bearer ${riderToken}`)
        .send({ availabilityStatus: 'ONLINE' });

      expect(onlineSuccessRes.status).toBe(200);
      expect(onlineSuccessRes.body.data.availabilityStatus).toBe('ONLINE');
    });
  });

  describe('Rider Location Updates', () => {
    let riderId;

    beforeEach(async () => {
      const regRes = await request(app)
        .post('/api/v1/riders/register')
        .set('Authorization', `Bearer ${riderToken}`)
        .send({
          vehicleType: 'SCOOTER',
          vehicleRegistration: 'DL-04-XY-9999',
        });
      riderId = regRes.body.data.rider._id;

      await Rider.findByIdAndUpdate(riderId, {
        verificationStatus: 'APPROVED',
        availabilityStatus: 'ONLINE',
      });
    });

    it('should update current location and persist to RiderLocationHistory', async () => {
      const testCoords = [77.2185, 28.6315];
      const res = await request(app)
        .put('/api/v1/riders/me/location')
        .set('Authorization', `Bearer ${riderToken}`)
        .send({
          coordinates: testCoords,
          accuracyMeters: 5,
          speedKmh: 28,
          bearingDegrees: 180,
          timestamp: new Date().toISOString(),
        });

      expect(res.status).toBe(200);
      expect(res.body.data.currentLocation.coordinates).toEqual(testCoords);

      // Verify in Rider model
      const riderInDb = await Rider.findById(riderId);
      expect(riderInDb.currentLocation.coordinates).toEqual(testCoords);

      // Verify in RiderLocationHistory
      const historyDocs = await RiderLocationHistory.find({ riderId });
      expect(historyDocs.length).toBe(1);
      expect(historyDocs[0].location.coordinates).toEqual(testCoords);
      expect(historyDocs[0].speedKmh).toBe(28);
    });

    it('should reject stale location update timestamp with 400 Bad Request', async () => {
      const staleTimestamp = new Date(Date.now() - 300 * 1000).toISOString(); // 5 minutes old (max age is 120s)
      const res = await request(app)
        .put('/api/v1/riders/me/location')
        .set('Authorization', `Bearer ${riderToken}`)
        .send({
          coordinates: [77.2185, 28.6315],
          timestamp: staleTimestamp,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('too stale');
    });
  });
});
