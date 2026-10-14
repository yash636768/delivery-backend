const request = require('supertest');
const app = require('../../src/app');
const User = require('../../src/modules/users/user.model');
const Rider = require('../../src/modules/riders/rider.model');
const Order = require('../../src/modules/orders/order.model');
const Delivery = require('../../src/modules/deliveries/delivery.model');
const { setupTestDB, cleanTestDB, closeTestDB } = require('../fixtures/db');
const { ROLES } = require('../../src/common/constants');
const { generateAccessToken } = require('../../src/common/utils/token');

describe('Phase 5: Dispatch Engine & Concurrency Control Integration Tests', () => {
  let customerToken;
  let customerUser;
  let riderToken1;
  let riderUser1;
  let riderToken2;
  let riderUser2;
  let adminToken;
  let orderId;

  // New Delhi Connaught Place
  const pickupCoords = [77.2167, 28.6328];
  const dropCoords = [77.2295, 28.6129];

  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  beforeEach(async () => {
    // 1. Create Customer
    customerUser = await User.create({
      name: 'Dispatch Customer',
      email: 'disp.cust@example.com',
      phone: '+919811111111',
      passwordHash: 'dummy',
      role: ROLES.CUSTOMER,
      accountStatus: 'ACTIVE',
    });
    customerToken = generateAccessToken(customerUser);

    // 2. Create Rider 1 (Close to pickup: 500m away, rating 5.0)
    riderUser1 = await User.create({
      name: 'Rider One',
      email: 'rider1@example.com',
      phone: '+919822222222',
      passwordHash: 'dummy',
      role: ROLES.RIDER,
      accountStatus: 'ACTIVE',
    });
    riderToken1 = generateAccessToken(riderUser1);

    await Rider.create({
      userId: riderUser1._id,
      vehicleType: 'MOTORCYCLE',
      vehicleRegistration: 'DL-01-AA-1111',
      verificationStatus: 'APPROVED',
      availabilityStatus: 'ONLINE',
      currentLocation: {
        type: 'Point',
        coordinates: [77.219, 28.635], // ~350m from pickup
      },
      lastLocationAt: new Date(),
      activeDeliveryCount: 0,
      maximumConcurrentDeliveries: 2,
      rating: 5.0,
    });

    // 3. Create Rider 2 (Further away: 2.5km away, rating 4.8)
    riderUser2 = await User.create({
      name: 'Rider Two',
      email: 'rider2@example.com',
      phone: '+919833333333',
      passwordHash: 'dummy',
      role: ROLES.RIDER,
      accountStatus: 'ACTIVE',
    });
    riderToken2 = generateAccessToken(riderUser2);

    await Rider.create({
      userId: riderUser2._id,
      vehicleType: 'MOTORCYCLE',
      vehicleRegistration: 'DL-02-BB-2222',
      verificationStatus: 'APPROVED',
      availabilityStatus: 'ONLINE',
      currentLocation: {
        type: 'Point',
        coordinates: [77.24, 28.65], // ~2.8km from pickup
      },
      lastLocationAt: new Date(),
      activeDeliveryCount: 0,
      maximumConcurrentDeliveries: 2,
      rating: 4.8,
    });

    // 4. Create Admin
    const adminUser = await User.create({
      name: 'Dispatch Admin',
      email: 'disp.admin@example.com',
      phone: '+919844444444',
      passwordHash: 'dummy',
      role: ROLES.ADMIN,
      accountStatus: 'ACTIVE',
    });
    adminToken = generateAccessToken(adminUser);

    // 5. Create Confirmed Order
    const orderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderType: 'PARCEL',
        pickupAddress: {
          recipientName: 'Pickup Boss',
          recipientPhone: '+919811111111',
          addressLine1: 'Connaught Place Central',
          locality: 'CP',
          city: 'New Delhi',
          state: 'Delhi',
          postalCode: '110001',
          coordinates: pickupCoords,
        },
        dropAddress: {
          recipientName: 'Drop Boss',
          recipientPhone: '+919811111112',
          addressLine1: 'India Gate Garden',
          locality: 'India Gate',
          city: 'New Delhi',
          state: 'Delhi',
          postalCode: '110001',
          coordinates: dropCoords,
        },
        packageDetails: { weightGrams: 800 },
      });

    orderId = orderRes.body.data.order._id;
  });

  afterEach(async () => {
    await cleanTestDB();
  });

  describe('Candidate Discovery & Ranking Algorithm', () => {
    it('should select Rider 1 (closer with 5.0 rating) over Rider 2', async () => {
      const res = await request(app)
        .post(`/api/v1/orders/${orderId}/dispatch`)
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const { delivery, offer } = res.body.data;

      expect(delivery.deliveryStatus).toBe('OFFERED');
      expect(offer).toBeDefined();

      // Offer should be given to Rider 1 (closest and lowest composite score)
      const rider1 = await Rider.findOne({ userId: riderUser1._id });
      expect(offer.riderId.toString()).toBe(rider1._id.toString());
      expect(offer.offerStatus).toBe('PENDING');
      expect(offer.score).toBeLessThan(0.4);
    });
  });

  describe('Offer Acceptance & Capacity Increment', () => {
    it('should allow assigned rider to accept offer and transition states atomically', async () => {
      const dispatchRes = await request(app)
        .post(`/api/v1/orders/${orderId}/dispatch`)
        .set('Authorization', `Bearer ${customerToken}`);

      const deliveryId = dispatchRes.body.data.delivery._id;

      const acceptRes = await request(app)
        .post(`/api/v1/deliveries/${deliveryId}/accept`)
        .set('Authorization', `Bearer ${riderToken1}`);

      expect(acceptRes.status).toBe(200);
      expect(acceptRes.body.data.delivery.deliveryStatus).toBe('ACCEPTED');
      expect(acceptRes.body.data.offer.offerStatus).toBe('ACCEPTED');

      // Verify Rider active delivery count incremented
      const rider1 = await Rider.findOne({ userId: riderUser1._id });
      expect(rider1.activeDeliveryCount).toBe(1);

      // Verify Order status is now ASSIGNED
      const updatedOrder = await Order.findById(orderId);
      expect(updatedOrder.orderStatus).toBe('ASSIGNED');
    });
  });

  describe('Offer Rejection & Next Candidate Discovery', () => {
    it('should pass offer to Rider 2 when Rider 1 rejects', async () => {
      const dispatchRes = await request(app)
        .post(`/api/v1/orders/${orderId}/dispatch`)
        .set('Authorization', `Bearer ${customerToken}`);

      const deliveryId = dispatchRes.body.data.delivery._id;

      // Rider 1 rejects
      const rejectRes = await request(app)
        .post(`/api/v1/deliveries/${deliveryId}/reject`)
        .set('Authorization', `Bearer ${riderToken1}`)
        .send({ reason: 'Vehicle tire puncture' });

      expect(rejectRes.status).toBe(200);
      expect(rejectRes.body.data.rejectedOffer.offerStatus).toBe('REJECTED');

      // Next offer should automatically target Rider 2!
      const nextOffer = rejectRes.body.data.nextOffer;
      expect(nextOffer).toBeDefined();
      const rider2 = await Rider.findOne({ userId: riderUser2._id });
      expect(nextOffer.riderId.toString()).toBe(rider2._id.toString());
    });
  });

  describe('Concurrency Protection', () => {
    it('should reject unauthorized or concurrent rider accepting an exclusive offer', async () => {
      const dispatchRes = await request(app)
        .post(`/api/v1/orders/${orderId}/dispatch`)
        .set('Authorization', `Bearer ${customerToken}`);

      const deliveryId = dispatchRes.body.data.delivery._id;

      // Rider 2 tries to accept offer meant exclusively for Rider 1
      const fraudAcceptRes = await request(app)
        .post(`/api/v1/deliveries/${deliveryId}/accept`)
        .set('Authorization', `Bearer ${riderToken2}`);

      expect(fraudAcceptRes.status).toBe(409);
      expect(fraudAcceptRes.body.code).toBe('CONFLICT');
    });

    it('should prevent multiple delivery documents for the same order', async () => {
      const call1 = request(app)
        .post(`/api/v1/orders/${orderId}/dispatch`)
        .set('Authorization', `Bearer ${customerToken}`);

      const call2 = request(app)
        .post(`/api/v1/orders/${orderId}/dispatch`)
        .set('Authorization', `Bearer ${customerToken}`);

      const [res1, res2] = await Promise.all([call1, call2]);

      expect(res1.status).toBe(200);
      expect(res2.status).toBe(200);

      // Verify only 1 delivery exists in MongoDB
      const count = await Delivery.countDocuments({ orderId });
      expect(count).toBe(1);
    });
  });

  describe('Admin Manual Reassignment', () => {
    it('should allow admin to manually reassign delivery to Rider 2', async () => {
      const dispatchRes = await request(app)
        .post(`/api/v1/orders/${orderId}/dispatch`)
        .set('Authorization', `Bearer ${customerToken}`);

      const deliveryId = dispatchRes.body.data.delivery._id;
      const rider2 = await Rider.findOne({ userId: riderUser2._id });

      const reassignRes = await request(app)
        .post(`/api/v1/admin/deliveries/${deliveryId}/reassign`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ targetRiderId: rider2._id.toString() });

      expect(reassignRes.status).toBe(200);
      expect(reassignRes.body.data.delivery.riderId.toString()).toBe(rider2._id.toString());
      expect(reassignRes.body.data.delivery.deliveryStatus).toBe('ACCEPTED');

      const updatedRider2 = await Rider.findById(rider2._id);
      expect(updatedRider2.activeDeliveryCount).toBe(1);
    });
  });
});
