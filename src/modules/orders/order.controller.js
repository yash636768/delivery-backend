const orderService = require('./order.service');
const { sendSuccess } = require('../../common/utils/response');

class OrderController {
  async create(req, res, next) {
    try {
      const order = await orderService.createOrder({
        customerId: req.user._id,
        ...req.body,
      });
      return sendSuccess(res, 201, 'Order created successfully', { order });
    } catch (error) {
      return next(error);
    }
  }

  async getAll(req, res, next) {
    try {
      const result = await orderService.listOrders(req.user, req.query);
      return sendSuccess(
        res,
        200,
        'Orders retrieved successfully',
        { orders: result.orders },
        result.pagination
      );
    } catch (error) {
      return next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const order = await orderService.getOrderById(req.params.id, req.user);
      return sendSuccess(res, 200, 'Order retrieved successfully', { order });
    } catch (error) {
      return next(error);
    }
  }

  async getByNumber(req, res, next) {
    try {
      const order = await orderService.getOrderByNumber(req.params.orderNumber, req.user);
      return sendSuccess(res, 200, 'Order retrieved successfully', { order });
    } catch (error) {
      return next(error);
    }
  }

  async confirm(req, res, next) {
    try {
      const order = await orderService.confirmOrder(
        req.params.id,
        req.user,
        req.body?.paymentMethod
      );
      return sendSuccess(res, 200, 'Order confirmed successfully', { order });
    } catch (error) {
      return next(error);
    }
  }

  async cancel(req, res, next) {
    try {
      const order = await orderService.cancelOrder(req.params.id, req.user, req.body.reason);
      return sendSuccess(res, 200, 'Order cancelled successfully', { order });
    } catch (error) {
      return next(error);
    }
  }

  async getTimeline(req, res, next) {
    try {
      const timeline = await orderService.getOrderTimeline(req.params.id, req.user);
      return sendSuccess(res, 200, 'Order timeline retrieved successfully', { timeline });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = new OrderController();
