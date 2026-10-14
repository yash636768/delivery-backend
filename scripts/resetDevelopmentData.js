const { connectDB, disconnectDB } = require('../src/config/database');
const Order = require('../src/modules/orders/order.model');
const OrderEvent = require('../src/modules/orders/orderEvent.model');
const Delivery = require('../src/modules/deliveries/delivery.model');
const DeliveryOffer = require('../src/modules/dispatch/deliveryOffer.model');
const RiderLocationHistory = require('../src/modules/riders/riderLocationHistory.model');
const Payment = require('../src/modules/payments/payment.model');
const Notification = require('../src/modules/notifications/notification.model');
const Review = require('../src/modules/reviews/review.model');
const IdempotencyRecord = require('../src/modules/idempotency/idempotency.model');
const AuditLog = require('../src/modules/audit/auditLog.model');

const resetDevelopmentData = async () => {
  try {
    console.log('[Reset] Connecting to MongoDB...');
    await connectDB();

    console.log('[Reset] Clearing development delivery, order, and transactional data...');
    await Promise.all([
      Order.deleteMany({}),
      OrderEvent.deleteMany({}),
      Delivery.deleteMany({}),
      DeliveryOffer.deleteMany({}),
      RiderLocationHistory.deleteMany({}),
      Payment.deleteMany({}),
      Notification.deleteMany({}),
      Review.deleteMany({}),
      IdempotencyRecord.deleteMany({}),
      AuditLog.deleteMany({}),
    ]);

    console.log('[Reset] Successfully cleaned all transactional development collections.');
    await disconnectDB();
    process.exit(0);
  } catch (error) {
    console.error('[Reset] Error resetting development data:', error);
    process.exit(1);
  }
};

if (require.main === module) {
  resetDevelopmentData();
}

module.exports = resetDevelopmentData;
