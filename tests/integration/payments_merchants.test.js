const request = require('supertest');
const app = require('../../src/app');
const User = require('../../src/modules/users/user.model');
const Order = require('../../src/modules/orders/order.model');
const { setupTestDB, cleanTestDB, closeTestDB } = require('../fixtures/db');
const { ROLES } = require('../../src/common/constants');
const { generateAccessToken } = require('../../src/common/utils/token');

describe('Phase 8: Payments, Mock Gateway, Merchants & Catalog Tests', () => {
  let customerUser;
  let customerToken;
  let adminUser;
  let adminToken;
  let merchantUser;
  let merchantToken;
  let orderDoc;

  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  beforeEach(async () => {
    customerUser = await User.create({
      name: 'Payer Customer',
      email: 'payer@example.com',
      phone: '+919511111111',
      passwordHash: 'dummy',
      role: ROLES.CUSTOMER,
      accountStatus: 'ACTIVE',
    });
    customerToken = generateAccessToken(customerUser);

    adminUser = await User.create({
      name: 'Finance Admin',
      email: 'finance.admin@example.com',
      phone: '+919522222222',
      passwordHash: 'dummy',
      role: ROLES.ADMIN,
      accountStatus: 'ACTIVE',
    });
    adminToken = generateAccessToken(adminUser);

    merchantUser = await User.create({
      name: 'Shop Owner',
      email: 'merchant.owner@example.com',
      phone: '+919533333333',
      passwordHash: 'dummy',
      role: ROLES.MERCHANT,
      accountStatus: 'ACTIVE',
    });
    merchantToken = generateAccessToken(merchantUser);

    orderDoc = await Order.create({
      orderNumber: 'ORD-PAY-001',
      customerId: customerUser._id,
      pickupAddressSnapshot: {
        recipientName: 'Sender',
        recipientPhone: '+919511111111',
        addressLine1: 'Connaught Place',
        locality: 'CP',
        city: 'Delhi',
        state: 'Delhi',
        postalCode: '110001',
        location: { type: 'Point', coordinates: [77.2, 28.6] },
      },
      dropAddressSnapshot: {
        recipientName: 'Receiver',
        recipientPhone: '+919511111112',
        addressLine1: 'India Gate',
        locality: 'India Gate',
        city: 'Delhi',
        state: 'Delhi',
        postalCode: '110001',
        location: { type: 'Point', coordinates: [77.22, 28.61] },
      },
      packageDetails: { weightGrams: 500 },
      pricingBreakdown: {},
      currency: 'INR',
      subtotal: 5000,
      deliveryFee: 5000,
      totalAmount: 5900,
      paymentMethod: 'MOCK_GATEWAY',
      paymentStatus: 'PENDING',
    });
  });

  afterEach(async () => {
    await cleanTestDB();
  });

  describe('Payment Lifecycle & Mock Gateway Verification', () => {
    it('should create payment intent, verify valid signature, and update order status', async () => {
      // 1. Create payment intent
      const createRes = await request(app)
        .post('/api/v1/payments/create')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderId: orderDoc._id.toString(),
          paymentMethod: 'MOCK_GATEWAY',
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.data.payment.paymentStatus).toBe('PENDING');
      expect(createRes.body.data.gatewayIntent).toBeDefined();

      const paymentId = createRes.body.data.payment._id;
      const validSignature = createRes.body.data.gatewayIntent.expectedSignature;

      // 2. Reject invalid signature
      const invalidVerifyRes = await request(app)
        .post(`/api/v1/payments/${paymentId}/verify`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          signature: 'invalid_signature_1234567890abcdef',
        });

      expect(invalidVerifyRes.status).toBe(400);
      expect(invalidVerifyRes.body.message).toContain('signature verification failed');

      // 3. Verify with valid signature
      const validVerifyRes = await request(app)
        .post(`/api/v1/payments/${paymentId}/verify`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          signature: validSignature,
        });

      expect(validVerifyRes.status).toBe(200);
      expect(validVerifyRes.body.data.payment.paymentStatus).toBe('COMPLETED');

      // 4. Verify order paymentStatus is COMPLETED
      const updatedOrder = await Order.findById(orderDoc._id);
      expect(updatedOrder.paymentStatus).toBe('COMPLETED');

      // 5. Admin processes refund
      const refundRes = await request(app)
        .post(`/api/v1/payments/${paymentId}/refund`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          amountMinorUnits: 2000,
          reason: 'Customer requested partial cancellation',
        });

      expect(refundRes.status).toBe(200);
      expect(refundRes.body.data.payment.refundStatus).toBe('COMPLETED');
      expect(refundRes.body.data.payment.paymentStatus).toBe('PARTIALLY_REFUNDED');
    });
  });

  describe('Merchant & Catalog Module', () => {
    it('should register merchant, create catalog product, and enforce SKU uniqueness', async () => {
      // 1. Register merchant
      const regRes = await request(app)
        .post('/api/v1/merchants/register')
        .set('Authorization', `Bearer ${merchantToken}`)
        .send({
          businessName: 'Organic Grocers',
          description: 'Farm fresh organic vegetables and fruits',
          contactPhone: '+919533333333',
        });

      expect(regRes.status).toBe(201);
      expect(regRes.body.data.merchant.businessName).toBe('Organic Grocers');

      // 2. Create product
      const productRes = await request(app)
        .post('/api/v1/merchants/products')
        .set('Authorization', `Bearer ${merchantToken}`)
        .send({
          name: 'Organic Honey 500g',
          sku: 'HONEY-500',
          category: 'GROCERY',
          priceMinorUnits: 45000, // 450.00 INR
          weightGrams: 500,
          availableQuantity: 50,
        });

      expect(productRes.status).toBe(201);
      expect(productRes.body.data.product.sku).toBe('HONEY-500');

      const productId = productRes.body.data.product._id;

      // 3. Reject duplicate SKU for same merchant
      const dupRes = await request(app)
        .post('/api/v1/merchants/products')
        .set('Authorization', `Bearer ${merchantToken}`)
        .send({
          name: 'Another Honey',
          sku: 'HONEY-500',
          priceMinorUnits: 50000,
          weightGrams: 500,
        });

      expect(dupRes.status).toBe(409);

      // 4. Public product read
      const getRes = await request(app).get(`/api/v1/products/${productId}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.data.product.name).toBe('Organic Honey 500g');
    });
  });
});
