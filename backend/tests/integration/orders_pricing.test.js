const request = require('supertest');
const app = require('../../src/app');
const PricingQuote = require('../../src/modules/pricing/pricingQuote.model');
const pricingService = require('../../src/modules/pricing/pricing.service');
const { setupTestDB, cleanTestDB, closeTestDB } = require('../fixtures/db');
const { calculateStraightLineDistance } = require('../../src/common/utils/distance');

describe('Phase 3: Addresses, Pricing & Order Lifecycle Integration Tests', () => {
  let customerToken;
  let anotherCustomerToken;

  // New Delhi Connaught Place to India Gate (~3.2 km)
  const pickupCoords = [77.2167, 28.6328];
  const dropCoords = [77.2295, 28.6129];

  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  beforeEach(async () => {
    pricingService.clearConfigCache();

    // 1. Register main customer
    const res1 = await request(app).post('/api/v1/auth/register').send({
      name: 'Order Tester',
      email: 'order.tester@example.com',
      phone: '+919871112233',
      password: 'Password123!',
      role: 'CUSTOMER',
    });
    customerToken = res1.body.data.accessToken;

    // 2. Register secondary customer
    const res2 = await request(app).post('/api/v1/auth/register').send({
      name: 'Another Customer',
      email: 'another.customer@example.com',
      phone: '+919879998877',
      password: 'Password123!',
      role: 'CUSTOMER',
    });
    anotherCustomerToken = res2.body.data.accessToken;
  });

  afterEach(async () => {
    await cleanTestDB();
  });

  describe('Geospatial & Distance Utility', () => {
    it('should calculate correct straight-line distance and validate coordinate bounds', () => {
      const { meters, kilometers } = calculateStraightLineDistance(pickupCoords, dropCoords);
      expect(meters).toBeGreaterThan(2000);
      expect(meters).toBeLessThan(4000);
      expect(kilometers).toBeCloseTo(meters / 1000, 1);

      // Invalid coordinates
      expect(() => calculateStraightLineDistance([200, 20], dropCoords)).toThrow();
      expect(() => calculateStraightLineDistance(pickupCoords, [50, 100])).toThrow();
    });
  });

  describe('Address Management', () => {
    it('should create and retrieve a saved address for customer', async () => {
      const res = await request(app)
        .post('/api/v1/addresses')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          label: 'Office',
          recipientName: 'Order Tester',
          recipientPhone: '+919871112233',
          addressLine1: 'Block A, Connaught Place',
          locality: 'CP',
          city: 'New Delhi',
          state: 'Delhi',
          postalCode: '110001',
          coordinates: pickupCoords,
          isDefault: true,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.address.label).toBe('Office');
      expect(res.body.data.address.location.coordinates).toEqual(pickupCoords);

      const listRes = await request(app)
        .get('/api/v1/addresses')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(listRes.status).toBe(200);
      expect(listRes.body.data.addresses.length).toBe(1);
    });
  });

  describe('Pricing Engine', () => {
    it('should generate a valid price quote with breakdown in integer minor units', async () => {
      const res = await request(app)
        .post('/api/v1/pricing/quote')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          origin: pickupCoords,
          destination: dropCoords,
          packageWeightGrams: 2500, // 2.5 kg -> base + distance + 2kg extra
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const quote = res.body.data.quote;
      expect(quote).toHaveProperty('quoteId');
      expect(quote.currency).toBe('INR');
      expect(quote.breakdown.baseFareMinorUnits).toBeGreaterThan(0);
      expect(quote.breakdown.weightChargeMinorUnits).toBeGreaterThan(0);
      expect(quote.breakdown.taxMinorUnits).toBeGreaterThan(0);
      expect(quote.breakdown.totalMinorUnits).toBe(
        quote.breakdown.subtotalMinorUnits + quote.breakdown.taxMinorUnits
      );
    });

    it('should reject expired quotes when creating orders', async () => {
      const quoteRes = await request(app)
        .post('/api/v1/pricing/quote')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          origin: pickupCoords,
          destination: dropCoords,
          packageWeightGrams: 1000,
        });

      const quoteId = quoteRes.body.data.quote.quoteId;

      // Manually simulate quote expiry
      await PricingQuote.updateOne({ quoteId }, { expiresAt: new Date(Date.now() - 1000) });

      const orderRes = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderType: 'PARCEL',
          pickupAddress: {
            recipientName: 'Pickup Person',
            recipientPhone: '+919999900001',
            addressLine1: 'Connaught Place',
            locality: 'CP',
            city: 'New Delhi',
            state: 'Delhi',
            postalCode: '110001',
            coordinates: pickupCoords,
          },
          dropAddress: {
            recipientName: 'Drop Person',
            recipientPhone: '+919999900002',
            addressLine1: 'India Gate',
            locality: 'India Gate',
            city: 'New Delhi',
            state: 'Delhi',
            postalCode: '110001',
            coordinates: dropCoords,
          },
          packageDetails: {
            weightGrams: 1000,
          },
          pricingQuoteId: quoteId,
        });

      expect(orderRes.status).toBe(400);
      expect(orderRes.body.message).toContain('expired');
    });

    it('should prevent race condition and double-claiming the same quote concurrently', async () => {
      const quoteRes = await request(app)
        .post('/api/v1/pricing/quote')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          origin: pickupCoords,
          destination: dropCoords,
          packageWeightGrams: 1000,
        });

      const quoteId = quoteRes.body.data.quote.quoteId;

      const orderPayload = {
        orderType: 'PARCEL',
        pickupAddress: {
          recipientName: 'Pickup Person',
          recipientPhone: '+919999900001',
          addressLine1: 'Connaught Place',
          locality: 'CP',
          city: 'New Delhi',
          state: 'Delhi',
          postalCode: '110001',
          coordinates: pickupCoords,
        },
        dropAddress: {
          recipientName: 'Drop Person',
          recipientPhone: '+919999900002',
          addressLine1: 'India Gate',
          locality: 'India Gate',
          city: 'New Delhi',
          state: 'Delhi',
          postalCode: '110001',
          coordinates: dropCoords,
        },
        packageDetails: {
          weightGrams: 1000,
        },
        pricingQuoteId: quoteId,
      };

      // Fire two concurrent order creation requests using the exact same quoteId
      const [res1, res2] = await Promise.all([
        request(app)
          .post('/api/v1/orders')
          .set('Authorization', `Bearer ${customerToken}`)
          .send(orderPayload),
        request(app)
          .post('/api/v1/orders')
          .set('Authorization', `Bearer ${customerToken}`)
          .send(orderPayload),
      ]);

      const statuses = [res1.status, res2.status].sort();
      // Exactly one request must succeed (201) and the duplicate must be rejected (400)
      expect(statuses).toEqual([201, 400]);
      const rejectedRes = res1.status === 400 ? res1 : res2;
      expect(rejectedRes.body.message).toContain('already been used');
    });
  });

  describe('Order Creation & Concurrency/Idempotency', () => {
    it('should create an order, calculate server-side pricing, and prevent duplicate creation via Idempotency-Key', async () => {
      const idempotencyKey = 'unique-client-order-key-999';
      const orderPayload = {
        orderType: 'PARCEL',
        pickupAddress: {
          recipientName: 'Sender Bob',
          recipientPhone: '+919888811111',
          addressLine1: 'Shop 10, Connaught Place',
          locality: 'Central Delhi',
          city: 'New Delhi',
          state: 'Delhi',
          postalCode: '110001',
          coordinates: pickupCoords,
        },
        dropAddress: {
          recipientName: 'Receiver Alice',
          recipientPhone: '+919888822222',
          addressLine1: 'House 5, India Gate Area',
          locality: 'Central Delhi',
          city: 'New Delhi',
          state: 'Delhi',
          postalCode: '110001',
          coordinates: dropCoords,
        },
        packageDetails: {
          weightGrams: 1500,
          packageType: 'BOX',
        },
        paymentMethod: 'COD',
      };

      // 1. Initial order creation
      const res1 = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${customerToken}`)
        .set('Idempotency-Key', idempotencyKey)
        .send(orderPayload);

      expect(res1.status).toBe(201);
      expect(res1.body.success).toBe(true);
      const createdOrder = res1.body.data.order;
      expect(createdOrder.orderNumber).toMatch(/^ORD-/);
      expect(createdOrder.totalAmount).toBeGreaterThan(0);
      expect(createdOrder.orderStatus).toBe('CONFIRMED');

      // 2. Duplicate idempotent request with same key and payload
      const res2 = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${customerToken}`)
        .set('Idempotency-Key', idempotencyKey)
        .send(orderPayload);

      expect(res2.status).toBe(201);
      expect(res2.body.data.order._id).toBe(createdOrder._id);
      expect(res2.body.data.order.orderNumber).toBe(createdOrder.orderNumber);
    });

    it('should prevent one customer from accessing another customer order', async () => {
      const orderRes = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderType: 'PARCEL',
          pickupAddress: {
            recipientName: 'Sender',
            recipientPhone: '+919888811111',
            addressLine1: 'Connaught Place',
            locality: 'CP',
            city: 'New Delhi',
            state: 'Delhi',
            postalCode: '110001',
            coordinates: pickupCoords,
          },
          dropAddress: {
            recipientName: 'Receiver',
            recipientPhone: '+919888822222',
            addressLine1: 'India Gate',
            locality: 'India Gate',
            city: 'New Delhi',
            state: 'Delhi',
            postalCode: '110001',
            coordinates: dropCoords,
          },
          packageDetails: { weightGrams: 500 },
        });

      const orderId = orderRes.body.data.order._id;

      // Customer 2 tries to access Customer 1's order
      const unauthorizedRes = await request(app)
        .get(`/api/v1/orders/${orderId}`)
        .set('Authorization', `Bearer ${anotherCustomerToken}`);

      expect(unauthorizedRes.status).toBe(403);
    });

    it('should cancel an eligible order and record timeline event', async () => {
      const orderRes = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderType: 'PARCEL',
          pickupAddress: {
            recipientName: 'Sender',
            recipientPhone: '+919888811111',
            addressLine1: 'Connaught Place',
            locality: 'CP',
            city: 'New Delhi',
            state: 'Delhi',
            postalCode: '110001',
            coordinates: pickupCoords,
          },
          dropAddress: {
            recipientName: 'Receiver',
            recipientPhone: '+919888822222',
            addressLine1: 'India Gate',
            locality: 'India Gate',
            city: 'New Delhi',
            state: 'Delhi',
            postalCode: '110001',
            coordinates: dropCoords,
          },
          packageDetails: { weightGrams: 500 },
        });

      const orderId = orderRes.body.data.order._id;

      const cancelRes = await request(app)
        .post(`/api/v1/orders/${orderId}/cancel`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ reason: 'Changed my mind, cancelling order' });

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.data.order.orderStatus).toBe('CANCELLED');

      const timelineRes = await request(app)
        .get(`/api/v1/orders/${orderId}/timeline`)
        .set('Authorization', `Bearer ${customerToken}`);

      expect(timelineRes.status).toBe(200);
      const events = timelineRes.body.data.timeline;
      expect(events.length).toBeGreaterThanOrEqual(2);
      expect(events[events.length - 1].newStatus).toBe('CANCELLED');
    });
  });
});
