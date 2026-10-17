const Order = require('../orders/order.model');
const Delivery = require('../deliveries/delivery.model');
const Rider = require('../riders/rider.model');
const Payment = require('../payments/payment.model');
const {
  ORDER_STATUS,
  DELIVERY_STATUS,
  PAYMENT_STATUS,
  RIDER_AVAILABILITY_STATUS,
} = require('../../common/constants');

class AnalyticsService {
  async getDashboardMetrics() {
    const [
      totalOrders,
      ordersByStatusRaw,
      deliveriesByStatusRaw,
      totalRiders,
      onlineRiders,
      activeDeliveriesRiders,
      financialsRaw,
    ] = await Promise.all([
      Order.countDocuments(),
      Order.aggregate([{ $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
      Delivery.aggregate([{ $group: { _id: '$deliveryStatus', count: { $sum: 1 } } }]),
      Rider.countDocuments(),
      Rider.countDocuments({ availabilityStatus: RIDER_AVAILABILITY_STATUS.ONLINE }),
      Rider.aggregate([
        { $group: { _id: null, totalActiveDeliveries: { $sum: '$activeDeliveryCount' } } },
      ]),
      Payment.aggregate([
        {
          $group: {
            _id: null,
            totalCollected: {
              $sum: {
                $cond: [
                  { $eq: ['$paymentStatus', PAYMENT_STATUS.COMPLETED] },
                  '$amountMinorUnits',
                  0,
                ],
              },
            },
            totalRefunded: {
              $sum: '$refundAmountMinorUnits',
            },
          },
        },
      ]),
    ]);

    const ordersByStatus = {};
    ordersByStatusRaw.forEach((item) => {
      ordersByStatus[item._id] = item.count;
    });

    const deliveriesByStatus = {};
    deliveriesByStatusRaw.forEach((item) => {
      deliveriesByStatus[item._id] = item.count;
    });

    const completedOrders = ordersByStatus[ORDER_STATUS.DELIVERED] || 0;
    const cancelledOrders = ordersByStatus[ORDER_STATUS.CANCELLED] || 0;
    const failedOrders = ordersByStatus[ORDER_STATUS.FAILED] || 0;
    const cancellationRate =
      totalOrders > 0 ? Number(((cancelledOrders / totalOrders) * 100).toFixed(2)) : 0;

    const financials = financialsRaw[0] || { totalCollected: 0, totalRefunded: 0 };

    return {
      overview: {
        totalOrders,
        completedOrders,
        cancelledOrders,
        failedOrders,
        cancellationRatePercentage: cancellationRate,
      },
      ordersByStatus,
      deliveriesByStatus,
      riders: {
        totalRiders,
        onlineRiders,
        currentActiveDeliveries: activeDeliveriesRiders[0]?.totalActiveDeliveries || 0,
      },
      financials: {
        totalCollectedPaise: financials.totalCollected,
        totalRefundedPaise: financials.totalRefunded,
        netRevenuePaise: financials.totalCollected - financials.totalRefunded,
        totalCollectedInr: (financials.totalCollected / 100).toFixed(2),
        totalRefundedInr: (financials.totalRefunded / 100).toFixed(2),
        netRevenueInr: ((financials.totalCollected - financials.totalRefunded) / 100).toFixed(2),
      },
    };
  }

  async getPerformanceMetrics(query = {}) {
    const match = {};
    if (query.startDate || query.endDate) {
      match.createdAt = {};
      if (query.startDate) match.createdAt.$gte = new Date(query.startDate);
      if (query.endDate) match.createdAt.$lte = new Date(query.endDate);
    }

    const durationMetrics = await Delivery.aggregate([
      {
        $match: {
          ...match,
          deliveryStatus: DELIVERY_STATUS.DELIVERED,
          deliveredAt: { $exists: true },
        },
      },
      {
        $project: {
          durationMinutes: {
            $divide: [{ $subtract: ['$deliveredAt', '$acceptedAt'] }, 1000 * 60],
          },
          transitMinutes: {
            $divide: [{ $subtract: ['$deliveredAt', '$pickedUpAt'] }, 1000 * 60],
          },
        },
      },
      {
        $group: {
          _id: null,
          avgTotalDurationMinutes: { $avg: '$durationMinutes' },
          avgTransitMinutes: { $avg: '$transitMinutes' },
          totalCompletedSample: { $sum: 1 },
        },
      },
    ]);

    const result = durationMetrics[0] || {
      avgTotalDurationMinutes: 0,
      avgTransitMinutes: 0,
      totalCompletedSample: 0,
    };

    return {
      averageTotalDurationMinutes: Number((result.avgTotalDurationMinutes || 0).toFixed(2)),
      averageTransitMinutes: Number((result.avgTransitMinutes || 0).toFixed(2)),
      sampleCount: result.totalCompletedSample,
    };
  }
}

module.exports = new AnalyticsService();
