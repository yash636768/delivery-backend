const paymentService = require('./payment.service');
const { sendSuccess } = require('../../common/utils/response');

class PaymentController {
  async create(req, res, next) {
    try {
      const result = await paymentService.createPayment({
        orderId: req.body.orderId,
        customerUser: req.user,
        paymentMethod: req.body.paymentMethod,
      });
      return sendSuccess(res, 201, 'Payment intent created successfully', result);
    } catch (error) {
      return next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const payment = await paymentService.getPaymentById(req.params.id, req.user);
      return sendSuccess(res, 200, 'Payment retrieved successfully', { payment });
    } catch (error) {
      return next(error);
    }
  }

  async verify(req, res, next) {
    try {
      const payment = await paymentService.verifyPayment(req.params.id, req.user, req.body);
      return sendSuccess(res, 200, 'Payment verified successfully', { payment });
    } catch (error) {
      return next(error);
    }
  }

  async refund(req, res, next) {
    try {
      const payment = await paymentService.refundPayment(req.params.id, req.user, req.body);
      return sendSuccess(res, 200, 'Payment refund processed successfully', { payment });
    } catch (error) {
      return next(error);
    }
  }

  async getOrderPayment(req, res, next) {
    try {
      const payment = await paymentService.getOrderPayment(req.params.id, req.user);
      return sendSuccess(res, 200, 'Order payment retrieved', { payment });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = new PaymentController();
