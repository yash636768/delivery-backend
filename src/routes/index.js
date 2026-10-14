const { Router } = require('express');
const healthRoutes = require('../modules/health/health.routes');
const authRoutes = require('../modules/auth/auth.routes');
const userRoutes = require('../modules/users/user.routes');
const addressRoutes = require('../modules/addresses/address.routes');
const pricingRoutes = require('../modules/pricing/pricing.routes');
const orderRoutes = require('../modules/orders/order.routes');
const riderRoutes = require('../modules/riders/rider.routes');
const dispatchRoutes = require('../modules/dispatch/dispatch.routes');
const deliveryRoutes = require('../modules/deliveries/delivery.routes');
const notificationRoutes = require('../modules/notifications/notification.routes');
const paymentRoutes = require('../modules/payments/payment.routes');
const paymentController = require('../modules/payments/payment.controller');
const merchantRoutes = require('../modules/merchants/merchant.routes');
const adminRoutes = require('../modules/admin/admin.routes');
const reviewRoutes = require('../modules/reviews/review.routes');
const authenticate = require('../middleware/authenticate');

const router = Router();

// Mount modules
router.use('/', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/addresses', addressRoutes);
router.use('/pricing', pricingRoutes);
router.use('/orders', orderRoutes);
router.get('/orders/:id/payment', authenticate, paymentController.getOrderPayment);
router.use('/riders', riderRoutes);
router.use('/deliveries', deliveryRoutes);
router.use('/notifications', notificationRoutes);
router.use('/payments', paymentRoutes);
router.use('/admin', adminRoutes);
router.use('/', reviewRoutes);
router.use('/', merchantRoutes);
router.use('/', dispatchRoutes);

module.exports = router;
