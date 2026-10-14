const request = require('supertest');
const app = require('../../src/app');
const User = require('../../src/modules/users/user.model');
const Rider = require('../../src/modules/riders/rider.model');
const Order = require('../../src/modules/orders/order.model');
const Delivery = require('../../src/modules/deliveries/delivery.model');
const DeliveryOffer = require('../../src/modules/dispatch/deliveryOffer.model');
const AuditLog = require('../../src/modules/audit/auditLog.model');
const { runAssignmentExpiryJob } = require('../../src/jobs/assignmentExpiry.job');
const { runScheduledOrdersJob } = require('../../src/jobs/scheduledOrders.job');
const { setupTestDB, cleanTestDB, closeTestDB } = require('../fixtures/db');
const { ROLES, DELIVERY_STATUS, ORDER_STATUS } = require('../../src/common/constants');
const { generateAccessToken } = require('../../src/common/utils/token');

describe('Phase 9: Admin APIs, Analytics, Reviews, Audit & Scheduled Jobs', () => {
  let customerUser;
  let customerToken;
  let adminUser;
  let adminToken;
  let riderUser;
  let riderDoc;
  let deliveryDoc;
  let orderDoc;

  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  beforeEach(async () => {
    customerUser = await User.create({
      name: 'Reviewer Customer',
      email: 'reviewer@example.com',
      phone: '+919411111111',
      passwordHash: 'dummy',
      role: ROLES.CUSTOMER,
      accountStatus: 'ACTIVE',
    });
    customerToken = generateAccessToken(customerUser);

    adminUser = await User.create({
      name: 'Master Admin',
      email: 'master.admin@example.com',
      phone: '+919422222222',
      passwordHash: 'dummy',
      role: ROLES.ADMIN,
      accountStatus: 'ACTIVE',
    });
    adminToken = generateAccessToken(adminUser);

    riderUser = await User.create({
      name: 'Rated Rider',
      email: 'rated.rider@example.com',
      phone: '+919433333333',
      passwordHash: 'dummy',
      role: ROLES.RIDER,
      accountStatus: 'ACTIVE',
    });

    riderDoc = await Rider.create({
      userId: riderUser._id,
      vehicleType: 'MOTORCYCLE',
      vehicleRegistration: 'DL-01-RR-9999',
      verificationStatus: 'APPROVED',
      availabilityStatus: 'ONLINE',
      rating: 5.0,
      totalRatingsCount: 0,
      currentLocation: {
        type: 'Point',
        coordinates: [77.2, 28.6],
      },
      lastLocationAt: new Date(),
    });

    orderDoc = await Order.create({
      orderNumber: 'ORD-ADMIN-001',
      customerId: customerUser._id,
      pickupAddressSnapshot: {
        recipientName: 'Sender',
        recipientPhone: '+919411111111',
        addressLine1: 'Connaught Place',
        locality: 'CP',
        city: 'Delhi',
        state: 'Delhi',
        postalCode: '110001',
        location: { type: 'Point', coordinates: [77.2, 28.6] },
      },
      dropAddressSnapshot: {
        recipientName: 'Receiver',
        recipientPhone: '+919411111112',
        addressLine1: 'India Gate',
        locality: 'India Gate',
        city: 'Delhi',
        state: 'Delhi',
        postalCode: '110001',
        location: { type: 'Point', coordinates: [77.22, 28.61] },
      },
      packageDetails: { weightGrams: 500 },
      pricingBreakdown: { baseFareMinorUnits: 4000, totalMinorUnits: 4720 },
      currency: 'INR',
      subtotal: 4000,
      deliveryFee: 4000,
      totalAmount: 4720,
      orderStatus: ORDER_STATUS.DELIVERED,
    });

    deliveryDoc = await Delivery.create({
      deliveryNumber: 'DEL-ADMIN-001',
      orderId: orderDoc._id,
      riderId: riderDoc._id,
      pickupLocationSnapshot: orderDoc.pickupAddressSnapshot,
      dropLocationSnapshot: orderDoc.dropAddressSnapshot,
      deliveryStatus: DELIVERY_STATUS.DELIVERED,
      deliveredAt: new Date(),
    });
  });

  afterEach(async () => {
    await cleanTestDB();
  });

  describe('Customer Reviews & Rider Rating Aggregates', () => {
    it('should allow customer to submit review for completed delivery and update rider average rating', async () => {
      const res = await request(app)
        .post(`/api/v1/deliveries/${deliveryDoc._id}/review`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          rating: 4,
          comment: 'Prompt delivery, very polite rider!',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.review.rating).toBe(4);

      // Verify rider aggregate rating was updated
      const updatedRider = await Rider.findById(riderDoc._id);
      expect(updatedRider.totalRatingsCount).toBe(1);
      expect(updatedRider.rating).toBe(4.0);

      // Duplicate review should be rejected with 409 Conflict
      const dupRes = await request(app)
        .post(`/api/v1/deliveries/${deliveryDoc._id}/review`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ rating: 5 });

      expect(dupRes.status).toBe(409);
    });
  });

  describe('Admin Authorization, Dashboard & User Status Audit', () => {
    it('should forbid non-admin users from accessing /admin endpoints', async () => {
      const res = await request(app)
        .get('/api/v1/admin/dashboard')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(403);
    });

    it('should provide dashboard metrics to administrator', async () => {
      const res = await request(app)
        .get('/api/v1/admin/dashboard')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.overview.totalOrders).toBe(1);
      expect(res.body.data.riders.totalRiders).toBe(1);
      expect(res.body.data.financials).toBeDefined();
    });

    it('should suspend a user account and write an audit log entry', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${customerUser._id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ accountStatus: 'SUSPENDED' });

      expect(res.status).toBe(200);
      expect(res.body.data.user.accountStatus).toBe('SUSPENDED');

      // Verify audit log entry
      const auditLog = await AuditLog.findOne({
        entityId: customerUser._id.toString(),
        action: 'UPDATE_USER_STATUS',
      });
      expect(auditLog).toBeDefined();
      expect(auditLog.safeMetadata.newStatus).toBe('SUSPENDED');
    });
  });

  describe('Scheduled Background Jobs & Expiry Recovery', () => {
    it('should expire pending offer and find next candidate when deadline passes', async () => {
      // Create a pending offer with past expiry
      const expiredOffer = await DeliveryOffer.create({
        deliveryId: deliveryDoc._id,
        riderId: riderDoc._id,
        offerStatus: 'PENDING',
        expiresAt: new Date(Date.now() - 5000), // 5 seconds ago
        attemptNumber: 1,
      });

      const result = await runAssignmentExpiryJob();
      expect(result.expiredCount).toBe(1);

      const checkOffer = await DeliveryOffer.findById(expiredOffer._id);
      expect(checkOffer.offerStatus).toBe('EXPIRED');
    });

    it('should auto-dispatch scheduled orders when scheduledAt is reached', async () => {
      const scheduledOrder = await Order.create({
        orderNumber: 'ORD-SCHED-999',
        customerId: customerUser._id,
        pickupAddressSnapshot: orderDoc.pickupAddressSnapshot,
        dropAddressSnapshot: orderDoc.dropAddressSnapshot,
        packageDetails: { weightGrams: 500 },
        pricingBreakdown: { baseFareMinorUnits: 4000, totalMinorUnits: 4720 },
        currency: 'INR',
        subtotal: 4000,
        deliveryFee: 4000,
        totalAmount: 4720,
        orderStatus: ORDER_STATUS.CONFIRMED,
        scheduledAt: new Date(Date.now() - 1000), // reached schedule time
      });

      const result = await runScheduledOrdersJob();
      expect(result.dispatchedCount).toBeGreaterThanOrEqual(1);

      const updated = await Order.findById(scheduledOrder._id);
      expect(updated.orderStatus).toBe(ORDER_STATUS.DISPATCHING);
    });
  });
});
