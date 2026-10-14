const Delivery = require('../modules/deliveries/delivery.model');
const { DELIVERY_STATUS } = require('../common/constants');
const logger = require('../config/logger');

const STALE_IN_TRANSIT_THRESHOLD_HOURS = 4;

const runStaleDeliveryMonitorJob = async () => {
  try {
    const staleThreshold = new Date(Date.now() - STALE_IN_TRANSIT_THRESHOLD_HOURS * 60 * 60 * 1000);

    const staleDeliveries = await Delivery.find({
      deliveryStatus: { $in: [DELIVERY_STATUS.IN_PROGRESS, DELIVERY_STATUS.ARRIVED_AT_PICKUP] },
      updatedAt: { $lt: staleThreshold },
    }).limit(20);

    if (staleDeliveries.length > 0) {
      logger.warn(
        { count: staleDeliveries.length, ids: staleDeliveries.map((d) => d._id) },
        'Detected stale in-transit deliveries requiring review'
      );
    }

    return { staleCount: staleDeliveries.length };
  } catch (err) {
    logger.error({ err }, 'Error running staleDeliveryMonitorJob');
    return { error: err.message };
  }
};

module.exports = { runStaleDeliveryMonitorJob };
