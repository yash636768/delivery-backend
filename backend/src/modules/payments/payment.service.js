const crypto = require('crypto');
const Payment = require('./payment.model');
const Order = require('../orders/order.model');
const OrderEvent = require('../orders/orderEvent.model');
const MockPaymentGateway = require('../../integrations/payments/mockPaymentGateway');
const notificationService = require('../notifications/notification.service');
const { PAYMENT_STATUS, PAYMENT_METHOD, ROLES } = require('../../common/constants');
const {
  NotFoundError,
  ForbiddenError,
  ConflictError,
  BadRequestError,
} = require('../../common/errors/AppError');

class PaymentService {
  async createPayment({ orderId, customerUser, paymentMethod = PAYMENT_METHOD.COD }) {
    const order = await Order.findById(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    if (
      customerUser.role !== ROLES.ADMIN &&
      order.customerId.toString() !== customerUser._id.toString()
    ) {
      throw new ForbiddenError('Unauthorized to create payment for this order');
    }

    if (order.paymentStatus === PAYMENT_STATUS.COMPLETED) {
      throw new ConflictError('Order payment has already been completed');
    }

    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
    const transactionReference = `PAY-${dateStr}-${randomHex}`;

    let gatewayIntent = null;
    if (paymentMethod === PAYMENT_METHOD.MOCK_GATEWAY) {
      gatewayIntent = MockPaymentGateway.createIntent({
        amountMinorUnits: order.totalAmount,
        currency: order.currency,
        transactionReference,
      });
    }

    const payment = await Payment.create({
      orderId: order._id,
      customerId: order.customerId,
      amountMinorUnits: order.totalAmount,
      currency: order.currency,
      paymentMethod,
      paymentStatus:
        paymentMethod === PAYMENT_METHOD.COD ? PAYMENT_STATUS.PENDING : PAYMENT_STATUS.PENDING,
      transactionReference,
      gatewayReference: gatewayIntent?.gatewayReference,
    });

    return {
      payment,
      gatewayIntent: gatewayIntent
        ? {
            gatewayReference: gatewayIntent.gatewayReference,
            expectedSignature: gatewayIntent.expectedSignature,
            note: 'Development-only mock payment adapter',
          }
        : null,
    };
  }

  async verifyPayment(paymentId, user, { gatewayReference, signature }) {
    const payment = await Payment.findById(paymentId);
    if (!payment) {
      throw new NotFoundError('Payment record not found');
    }

    if (payment.paymentStatus === PAYMENT_STATUS.COMPLETED) {
      return payment; // Idempotent
    }

    if (payment.paymentMethod === PAYMENT_METHOD.MOCK_GATEWAY) {
      if (!signature) {
        throw new BadRequestError('Payment signature is required for verification');
      }

      const isValid = MockPaymentGateway.verifySignature({
        transactionReference: payment.transactionReference,
        amountMinorUnits: payment.amountMinorUnits,
        currency: payment.currency,
        signature,
      });

      if (!isValid) {
        payment.paymentStatus = PAYMENT_STATUS.FAILED;
        await payment.save();
        throw new BadRequestError('Invalid payment gateway signature verification failed');
      }

      payment.paymentStatus = PAYMENT_STATUS.COMPLETED;
      payment.verifiedAt = new Date();
      payment.gatewayReference = gatewayReference || payment.gatewayReference;
      payment.signature = signature;
      await payment.save();
    } else if (payment.paymentMethod === PAYMENT_METHOD.COD) {
      payment.paymentStatus = PAYMENT_STATUS.COMPLETED;
      payment.verifiedAt = new Date();
      await payment.save();
    }

    // Update Order payment status
    await Order.findByIdAndUpdate(payment.orderId, {
      paymentStatus: PAYMENT_STATUS.COMPLETED,
    });

    await OrderEvent.create({
      orderId: payment.orderId,
      previousStatus: null,
      newStatus: 'PAYMENT_COMPLETED',
      actorId: user._id,
      actorRole: user.role,
      reason: `Payment verified via ${payment.paymentMethod}`,
      metadata: { transactionReference: payment.transactionReference },
    });

    await notificationService.createNotification({
      userId: payment.customerId,
      type: 'PAYMENT_COMPLETED',
      title: 'Payment Successful',
      message: `Payment of ${payment.amountMinorUnits / 100} ${payment.currency} was verified successfully.`,
      payload: { paymentId: payment._id },
    });

    return payment;
  }

  async refundPayment(paymentId, adminUser, { amountMinorUnits, reason }) {
    const payment = await Payment.findById(paymentId);
    if (!payment) {
      throw new NotFoundError('Payment record not found');
    }

    if (payment.paymentStatus !== PAYMENT_STATUS.COMPLETED) {
      throw new ConflictError('Cannot refund an uncompleted payment');
    }

    const refundAmount = amountMinorUnits || payment.amountMinorUnits;
    if (payment.refundAmountMinorUnits + refundAmount > payment.amountMinorUnits) {
      throw new BadRequestError('Refund amount exceeds total eligible charge amount');
    }

    payment.refundAmountMinorUnits += refundAmount;
    payment.refundStatus = 'COMPLETED';

    if (payment.refundAmountMinorUnits === payment.amountMinorUnits) {
      payment.paymentStatus = PAYMENT_STATUS.REFUNDED;
    } else {
      payment.paymentStatus = PAYMENT_STATUS.PARTIALLY_REFUNDED;
    }

    await payment.save();

    await Order.findByIdAndUpdate(payment.orderId, {
      paymentStatus: payment.paymentStatus,
    });

    await OrderEvent.create({
      orderId: payment.orderId,
      previousStatus: null,
      newStatus: payment.paymentStatus,
      actorId: adminUser._id,
      actorRole: ROLES.ADMIN,
      reason: `Refund processed: ${reason || 'Customer refund'}`,
      metadata: { refundAmountMinorUnits: refundAmount },
    });

    return payment;
  }

  async getOrderPayment(orderId, user) {
    const order = await Order.findById(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    if (user.role !== ROLES.ADMIN && order.customerId.toString() !== user._id.toString()) {
      throw new ForbiddenError('Unauthorized to access payment details');
    }

    const payment = await Payment.findOne({ orderId }).sort({ createdAt: -1 });
    return payment;
  }

  async getPaymentById(paymentId, user) {
    const payment = await Payment.findById(paymentId);
    if (!payment) {
      throw new NotFoundError('Payment not found');
    }

    if (user.role !== ROLES.ADMIN && payment.customerId.toString() !== user._id.toString()) {
      throw new ForbiddenError('Unauthorized to access payment details');
    }

    return payment;
  }
}

module.exports = new PaymentService();
