const request = require('supertest');
const app = require('../../src/app');
const User = require('../../src/modules/users/user.model');
const Rider = require('../../src/modules/riders/rider.model');
const Order = require('../../src/modules/orders/order.model');
const Delivery = require('../../src/modules/deliveries/delivery.model');
const Notification = require('../../src/modules/notifications/notification.model');
const notificationService = require('../../src/modules/notifications/notification.service');
const { setupTestDB, cleanTestDB, closeTestDB } = require('../fixtures/db');
const { ROLES, DELIVERY_STATUS, ORDER_STATUS } = require('../../src/common/constants');
const { generateAccessToken } = require('../../src/common/utils/token');

describe('Phase 7: Notifications Outbox, Failures & Returns Integration Tests', () => {
  let customerUser;
  let customerToken;
  let riderUser;
  let riderToken;
  let riderDoc;
  let orderDoc;
  let deliveryDoc;

  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  beforeEach(async () => {
    customerUser = await User.create({
      name: 'Notification Customer',
      email: 'notif.cust@example.com',
      phone: '+919611111111',
      passwordHash: 'dummy',
      role: ROLES.CUSTOMER,
      accountStatus: 'ACTIVE',
    });
    customerToken = generateAccessToken(customerUser);

    riderUser = await User.create({
      name: 'Fail Rider',
      email: 'fail.rider@example.com',
      phone: '+919622222222',
      passwordHash: 'dummy',
      role: ROLES.RIDER,
      accountStatus: 'ACTIVE',
    });
    riderToken = generateAccessToken(riderUser);

    riderDoc = await Rider.create({
      userId: riderUser._id,
      vehicleType: 'MOTORCYCLE',
      vehicleRegistration: 'DL-05-FL-1234',
      verificationStatus: 'APPROVED',
      availabilityStatus: 'ONLINE',
      activeDeliveryCount: 1,
      maximumConcurrentDeliveries: 2,
    });

    orderDoc = await Order.create({
      orderNumber: 'ORD-FAIL-001',
      customerId: customerUser._id,
      pickupAddressSnapshot: {
        recipientName: 'Sender',
        recipientPhone: '+919611111111',
        addressLine1: 'CP',
        locality: 'CP',
        city: 'Delhi',
        state: 'Delhi',
        postalCode: '110001',
        location: { type: 'Point', coordinates: [77.2, 28.6] },
      },
      dropAddressSnapshot: {
        recipientName: 'Receiver',
        recipientPhone: '+919611111112',
        addressLine1: 'Noida',
        locality: 'Sec 18',
        city: 'Noida',
        state: 'UP',
        postalCode: '201301',
        location: { type: 'Point', coordinates: [77.3, 28.5] },
      },
      packageDetails: { weightGrams: 500 },
      pricingBreakdown: {},
      currency: 'INR',
      subtotal: 5000,
      deliveryFee: 5000,
      totalAmount: 5000,
      orderStatus: ORDER_STATUS.PICKED_UP,
    });

    deliveryDoc = await Delivery.create({
      deliveryNumber: 'DEL-FAIL-001',
      orderId: orderDoc._id,
      riderId: riderDoc._id,
      pickupLocationSnapshot: orderDoc.pickupAddressSnapshot,
      dropLocationSnapshot: orderDoc.dropAddressSnapshot,
      deliveryStatus: DELIVERY_STATUS.PICKED_UP,
    });
  });

  afterEach(async () => {
    await cleanTestDB();
  });

  describe('Notification Outbox & Lifecycle', () => {
    it('should create persistent notification and allow user to read and query unread count', async () => {
      // 1. Create a notification for customer
      await notificationService.createNotification({
        userId: customerUser._id,
        type: 'ORDER_CONFIRMED',
        title: 'Order Confirmed',
        message: 'Your order #ORD-FAIL-001 has been confirmed.',
      });

      // 2. Query unread count
      const countRes = await request(app)
        .get('/api/v1/notifications/unread-count')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(countRes.status).toBe(200);
      expect(countRes.body.data.unreadCount).toBe(1);

      // 3. List notifications
      const listRes = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(listRes.status).toBe(200);
      expect(listRes.body.data.notifications.length).toBe(1);
      const notifId = listRes.body.data.notifications[0]._id;

      // 4. Mark notification as read
      const readRes = await request(app)
        .patch(`/api/v1/notifications/${notifId}/read`)
        .set('Authorization', `Bearer ${customerToken}`);

      expect(readRes.status).toBe(200);
      expect(readRes.body.data.notification.deliveryStatus).toBe('READ');

      // 5. Verify unread count is now 0
      const countAfterRes = await request(app)
        .get('/api/v1/notifications/unread-count')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(countAfterRes.body.data.unreadCount).toBe(0);
    });

    it('should process failed/queued notifications in retry job', async () => {
      await Notification.create({
        userId: customerUser._id,
        type: 'ALERT',
        title: 'Retry Test',
        message: 'Outbox Retry Message',
        deliveryStatus: 'QUEUED',
        attempts: 1,
      });

      const result = await notificationService.retryFailedNotifications(3);
      expect(result.processedCount).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Delivery Failure & Return Workflows', () => {
    it('should handle delivery failure, release rider capacity, and notify customer', async () => {
      const failRes = await request(app)
        .post(`/api/v1/deliveries/${deliveryDoc._id}/fail`)
        .set('Authorization', `Bearer ${riderToken}`)
        .send({
          reason: 'Customer phone unreachable and premises locked',
          evidenceNotes: 'Waited 15 minutes at drop gate',
        });

      expect(failRes.status).toBe(200);
      expect(failRes.body.data.delivery.deliveryStatus).toBe('FAILED');
      expect(failRes.body.data.delivery.failureReason).toContain('premises locked');

      // Check Order status is FAILED
      const updatedOrder = await Order.findById(orderDoc._id);
      expect(updatedOrder.orderStatus).toBe('FAILED');

      // Check Rider capacity released
      const updatedRider = await Rider.findById(riderDoc._id);
      expect(updatedRider.activeDeliveryCount).toBe(0);
      expect(updatedRider.totalCancelledDeliveries).toBe(1);

      // Verify customer received failure notification
      const notifs = await Notification.find({ userId: customerUser._id, type: 'DELIVERY_FAILED' });
      expect(notifs.length).toBe(1);
      expect(notifs[0].title).toBe('Delivery Failed');
    });

    it('should handle return to sender lifecycle', async () => {
      // 1. Initiate return
      const returnRes = await request(app)
        .post(`/api/v1/deliveries/${deliveryDoc._id}/return`)
        .set('Authorization', `Bearer ${riderToken}`)
        .send({ reason: 'Recipient address invalid' });

      expect(returnRes.status).toBe(200);
      expect(returnRes.body.data.delivery.deliveryStatus).toBe('RETURN_REQUIRED');

      // 2. Complete return
      const completeRes = await request(app)
        .post(`/api/v1/deliveries/${deliveryDoc._id}/complete-return`)
        .set('Authorization', `Bearer ${riderToken}`);

      expect(completeRes.status).toBe(200);
      expect(completeRes.body.data.delivery.deliveryStatus).toBe('RETURNED');

      const updatedOrder = await Order.findById(orderDoc._id);
      expect(updatedOrder.orderStatus).toBe('RETURNED');
    });
  });
});
