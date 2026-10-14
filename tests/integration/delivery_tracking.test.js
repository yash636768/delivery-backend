const http = require('http');
const request = require('supertest');
const { io: Client } = require('socket.io-client');
const app = require('../../src/app');
const User = require('../../src/modules/users/user.model');
const Rider = require('../../src/modules/riders/rider.model');
const Order = require('../../src/modules/orders/order.model');
const Delivery = require('../../src/modules/deliveries/delivery.model');
const { initSocket, closeSocket } = require('../../src/config/socket');
const { setupTestDB, cleanTestDB, closeTestDB } = require('../fixtures/db');
const { ROLES, DELIVERY_STATUS, ORDER_STATUS } = require('../../src/common/constants');
const { generateAccessToken } = require('../../src/common/utils/token');

describe('Phase 6: Delivery State Machine, Tracking & Proof of Delivery Tests', () => {
  let server;
  let serverPort;
  let customerUser;
  let customerToken;
  let anotherCustomerUser;
  let anotherCustomerToken;
  let riderUser;
  let riderToken;
  let riderDoc;
  let deliveryDoc;
  let orderDoc;

  const pickupCoords = [77.2167, 28.6328];
  const dropCoords = [77.2295, 28.6129];

  beforeAll(async () => {
    await setupTestDB();

    // Spin up real HTTP server with Socket.IO for socket integration tests
    server = http.createServer(app);
    initSocket(server);
    await new Promise((resolve) => {
      server.listen(0, () => {
        serverPort = server.address().port;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await closeSocket();
    await new Promise((resolve) => server.close(resolve));
    await closeTestDB();
  });

  beforeEach(async () => {
    // 1. Create main customer
    customerUser = await User.create({
      name: 'Tracking Customer',
      email: 'track.cust@example.com',
      phone: '+919711111111',
      passwordHash: 'dummy',
      role: ROLES.CUSTOMER,
      accountStatus: 'ACTIVE',
    });
    customerToken = generateAccessToken(customerUser);

    // 2. Create another customer (for unauthorized subscription tests)
    anotherCustomerUser = await User.create({
      name: 'Other Customer',
      email: 'other.cust@example.com',
      phone: '+919722222222',
      passwordHash: 'dummy',
      role: ROLES.CUSTOMER,
      accountStatus: 'ACTIVE',
    });
    anotherCustomerToken = generateAccessToken(anotherCustomerUser);

    // 3. Create Rider
    riderUser = await User.create({
      name: 'Transit Rider',
      email: 'transit.rider@example.com',
      phone: '+919733333333',
      passwordHash: 'dummy',
      role: ROLES.RIDER,
      accountStatus: 'ACTIVE',
    });
    riderToken = generateAccessToken(riderUser);

    riderDoc = await Rider.create({
      userId: riderUser._id,
      vehicleType: 'MOTORCYCLE',
      vehicleRegistration: 'DL-09-TR-7777',
      verificationStatus: 'APPROVED',
      availabilityStatus: 'ONLINE',
      currentLocation: {
        type: 'Point',
        coordinates: pickupCoords,
      },
      lastLocationAt: new Date(),
      activeDeliveryCount: 1,
      maximumConcurrentDeliveries: 2,
    });

    // 4. Create Order
    orderDoc = await Order.create({
      orderNumber: 'ORD-TEST-000001',
      customerId: customerUser._id,
      orderType: 'PARCEL',
      pickupAddressSnapshot: {
        recipientName: 'Pickup Recipient',
        recipientPhone: '+919711111111',
        addressLine1: 'Connaught Place Central',
        locality: 'CP',
        city: 'New Delhi',
        state: 'Delhi',
        postalCode: '110001',
        location: { type: 'Point', coordinates: pickupCoords },
      },
      dropAddressSnapshot: {
        recipientName: 'Drop Recipient',
        recipientPhone: '+919711111112',
        addressLine1: 'India Gate Garden',
        locality: 'India Gate',
        city: 'New Delhi',
        state: 'Delhi',
        postalCode: '110001',
        location: { type: 'Point', coordinates: dropCoords },
      },
      packageDetails: { weightGrams: 500 },
      pricingBreakdown: {},
      currency: 'INR',
      subtotal: 5000,
      deliveryFee: 5000,
      totalAmount: 5900,
      paymentMethod: 'COD',
      paymentStatus: 'PENDING',
      orderStatus: ORDER_STATUS.ASSIGNED,
    });

    // 5. Create Delivery in ACCEPTED status assigned to riderDoc
    deliveryDoc = await Delivery.create({
      deliveryNumber: 'DEL-TEST-000001',
      orderId: orderDoc._id,
      riderId: riderDoc._id,
      pickupLocationSnapshot: orderDoc.pickupAddressSnapshot,
      dropLocationSnapshot: orderDoc.dropAddressSnapshot,
      deliveryStatus: DELIVERY_STATUS.ACCEPTED,
      assignedAt: new Date(),
      acceptedAt: new Date(),
    });
  });

  afterEach(async () => {
    await cleanTestDB();
  });

  describe('Delivery State Machine Progression', () => {
    it('should progress through arrival, pickup, transit, and arrival at dropoff', async () => {
      // 1. Rider arrives at pickup
      const arrivePickupRes = await request(app)
        .post(`/api/v1/deliveries/${deliveryDoc._id}/arrive-pickup`)
        .set('Authorization', `Bearer ${riderToken}`);

      expect(arrivePickupRes.status).toBe(200);
      expect(arrivePickupRes.body.data.delivery.deliveryStatus).toBe('ARRIVED_AT_PICKUP');

      // 2. Rider confirms pickup (generates completion OTP)
      const pickupRes = await request(app)
        .post(`/api/v1/deliveries/${deliveryDoc._id}/confirm-pickup`)
        .set('Authorization', `Bearer ${riderToken}`);

      expect(pickupRes.status).toBe(200);
      expect(pickupRes.body.data.delivery.deliveryStatus).toBe('PICKED_UP');
      expect(pickupRes.body.data).toHaveProperty('plainOtp');

      // 3. Rider starts transit
      const transitRes = await request(app)
        .post(`/api/v1/deliveries/${deliveryDoc._id}/start-transit`)
        .set('Authorization', `Bearer ${riderToken}`);

      expect(transitRes.status).toBe(200);
      expect(transitRes.body.data.delivery.deliveryStatus).toBe('IN_PROGRESS');

      // 4. Rider arrives at dropoff
      const arriveDropoffRes = await request(app)
        .post(`/api/v1/deliveries/${deliveryDoc._id}/arrive-dropoff`)
        .set('Authorization', `Bearer ${riderToken}`);

      expect(arriveDropoffRes.status).toBe(200);
      expect(arriveDropoffRes.body.data.delivery.deliveryStatus).toBe('ARRIVED_AT_DROPOFF');
    });

    it('should reject invalid out-of-order transitions', async () => {
      // Trying to arrive at dropoff while in ACCEPTED status (before pickup)
      const invalidRes = await request(app)
        .post(`/api/v1/deliveries/${deliveryDoc._id}/arrive-dropoff`)
        .set('Authorization', `Bearer ${riderToken}`);

      expect(invalidRes.status).toBe(409);
      expect(invalidRes.body.code).toBe('CONFLICT');
    });
  });

  describe('Proof of Delivery (OTP Verification)', () => {
    it('should verify correct OTP, mark delivery DELIVERED, and release rider capacity', async () => {
      // Advance to PICKED_UP and get OTP
      const pickupRes = await request(app)
        .post(`/api/v1/deliveries/${deliveryDoc._id}/confirm-pickup`)
        .set('Authorization', `Bearer ${riderToken}`);

      const plainOtp = pickupRes.body.data.plainOtp;

      // Advance to IN_PROGRESS
      await request(app)
        .post(`/api/v1/deliveries/${deliveryDoc._id}/start-transit`)
        .set('Authorization', `Bearer ${riderToken}`);

      // Attempt verification with WRONG OTP
      const wrongOtpRes = await request(app)
        .post(`/api/v1/deliveries/${deliveryDoc._id}/proof-of-delivery`)
        .set('Authorization', `Bearer ${riderToken}`)
        .send({ otp: '000000' });

      expect(wrongOtpRes.status).toBe(400);
      expect(wrongOtpRes.body.message).toContain('Invalid delivery OTP');

      // Attempt verification with CORRECT OTP
      const successRes = await request(app)
        .post(`/api/v1/deliveries/${deliveryDoc._id}/proof-of-delivery`)
        .set('Authorization', `Bearer ${riderToken}`)
        .send({
          otp: plainOtp,
          recipientNotes: 'Handed to recipient in person at front door',
        });

      expect(successRes.status).toBe(200);
      expect(successRes.body.data.delivery.deliveryStatus).toBe('DELIVERED');

      // Verify rider active delivery count decremented back to 0
      const updatedRider = await Rider.findById(riderDoc._id);
      expect(updatedRider.activeDeliveryCount).toBe(0);
      expect(updatedRider.totalCompletedDeliveries).toBe(1);

      // Verify order status is DELIVERED
      const updatedOrder = await Order.findById(orderDoc._id);
      expect(updatedOrder.orderStatus).toBe('DELIVERED');
    });
  });

  describe('Real-Time Tracking REST & Socket.IO Authorization', () => {
    it('should return tracking details with ETA via REST endpoint', async () => {
      const res = await request(app)
        .get(`/api/v1/deliveries/${deliveryDoc._id}/tracking`)
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.tracking.deliveryStatus).toBe('ACCEPTED');
      expect(res.body.data.tracking.pickupLocation.coordinates).toEqual(pickupCoords);
    });

    it('should allow authorized customer to subscribe to delivery room over Socket.IO and reject unauthorized user', (done) => {
      // 1. Authorized customer client connects
      const authSocket = Client(`http://localhost:${serverPort}`, {
        auth: { token: customerToken },
        transports: ['websocket'],
      });

      authSocket.on('connect', () => {
        authSocket.emit('delivery:subscribe', { deliveryId: deliveryDoc._id.toString() });
      });

      authSocket.on('delivery:subscribed', (data) => {
        expect(data.deliveryId.toString()).toBe(deliveryDoc._id.toString());
        authSocket.close();

        // 2. Unauthorized client attempts subscription
        const unauthorizedSocket = Client(`http://localhost:${serverPort}`, {
          auth: { token: anotherCustomerToken },
          transports: ['websocket'],
        });

        unauthorizedSocket.on('connect', () => {
          unauthorizedSocket.emit('delivery:subscribe', { deliveryId: deliveryDoc._id.toString() });
        });

        unauthorizedSocket.on('error', (err) => {
          expect(err.message).toContain('Unauthorized');
          unauthorizedSocket.close();
          done();
        });
      });
    });
  });
});
