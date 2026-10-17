const Order = require('../modules/orders/order.model');
const dispatchService = require('../modules/dispatch/dispatch.service');
const { ORDER_STATUS, ROLES } = require('../common/constants');
const logger = require('../config/logger');

const runScheduledOrdersJob = async () => {
  try {
    const readyOrders = await Order.find({
      orderStatus: ORDER_STATUS.CONFIRMED,
      scheduledAt: { $lte: new Date() },
    }).limit(20);

    if (readyOrders.length === 0) return { dispatchedCount: 0 };

    let dispatchedCount = 0;
    for (const order of readyOrders) {
      logger.info(
        { orderId: order._id, orderNumber: order.orderNumber },
        'Dispatching scheduled order'
      );
      await dispatchService.dispatchOrder(order._id, {
        role: ROLES.ADMIN,
        _id: order.customerId,
      });
      dispatchedCount++;
    }

    return { dispatchedCount };
  } catch (err) {
    logger.error({ err }, 'Error running scheduledOrdersJob');
    return { error: err.message };
  }
};

module.exports = { runScheduledOrdersJob };
