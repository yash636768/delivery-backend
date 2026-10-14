const Delivery = require('./delivery.model');
const Order = require('../orders/order.model');
const Rider = require('../riders/rider.model');
const OrderEvent = require('../orders/orderEvent.model');
const notificationService = require('../notifications/notification.service');
const { DELIVERY_STATUS, ORDER_STATUS, ROLES } = require('../../common/constants');
const {
  NotFoundError,
  ForbiddenError,
  ConflictError,
  BadRequestError,
} = require('../../common/errors/AppError');
const { getIO } = require('../../config/socket');

class DeliveryFailureService {
  /**
   * Reports an unrecoverable delivery attempt failure (e.g. damaged package, recipient untraceable)
   */
  async reportDeliveryFailure(deliveryId, riderUser, { reason, evidenceNotes }) {
    if (!reason) {
      throw new BadRequestError('Failure reason must be provided');
    }

    const delivery = await Delivery.findById(deliveryId).populate('orderId');
    if (!delivery) {
      throw new NotFoundError('Delivery not found');
    }

    const rider = await Rider.findOne({ userId: riderUser._id });
    if (!rider || delivery.riderId.toString() !== rider._id.toString()) {
      throw new ForbiddenError('Only the assigned rider can report delivery failure');
    }

    const validStatuses = [
      DELIVERY_STATUS.PICKED_UP,
      DELIVERY_STATUS.IN_PROGRESS,
      DELIVERY_STATUS.ARRIVED_AT_DROPOFF,
    ];

    if (!validStatuses.includes(delivery.deliveryStatus)) {
      throw new ConflictError(
        `Cannot report delivery failure from status '${delivery.deliveryStatus}'`
      );
    }

    const previousStatus = delivery.deliveryStatus;
    delivery.deliveryStatus = DELIVERY_STATUS.FAILED;
    delivery.failureReason = `${reason}${evidenceNotes ? ` | Notes: ${evidenceNotes}` : ''}`;
    await delivery.save();

    // Transition order to FAILED or RETURN_REQUIRED
    await Order.findByIdAndUpdate(delivery.orderId._id, {
      orderStatus: ORDER_STATUS.FAILED,
    });

    // Release rider capacity safely
    await Rider.findByIdAndUpdate(rider._id, {
      $inc: { activeDeliveryCount: -1, totalCancelledDeliveries: 1 },
    });

    // Record timeline audit
    await OrderEvent.create({
      orderId: delivery.orderId._id,
      previousStatus,
      newStatus: DELIVERY_STATUS.FAILED,
      actorId: riderUser._id,
      actorRole: ROLES.RIDER,
      reason: delivery.failureReason,
    });

    // Notify customer
    await notificationService.createNotification({
      userId: delivery.orderId.customerId,
      type: 'DELIVERY_FAILED',
      title: 'Delivery Failed',
      message: `Your delivery #${delivery.deliveryNumber} could not be completed: ${reason}`,
      payload: { deliveryId: delivery._id, reason },
    });

    try {
      const io = getIO();
      io.to(`delivery:${delivery._id}`).emit('delivery:status_changed', {
        deliveryId: delivery._id,
        previousStatus,
        newStatus: DELIVERY_STATUS.FAILED,
        reason: delivery.failureReason,
      });
    } catch (_) {}

    return delivery;
  }

  /**
   * Initiates a return to sender workflow
   */
  async initiateReturn(deliveryId, actorUser, { reason = 'Return initiated' }) {
    const delivery = await Delivery.findById(deliveryId).populate('orderId');
    if (!delivery) {
      throw new NotFoundError('Delivery not found');
    }

    const previousStatus = delivery.deliveryStatus;
    delivery.deliveryStatus = DELIVERY_STATUS.RETURN_REQUIRED;
    await delivery.save();

    await Order.findByIdAndUpdate(delivery.orderId._id, {
      orderStatus: ORDER_STATUS.RETURN_REQUIRED,
    });

    await OrderEvent.create({
      orderId: delivery.orderId._id,
      previousStatus,
      newStatus: DELIVERY_STATUS.RETURN_REQUIRED,
      actorId: actorUser._id,
      actorRole: actorUser.role,
      reason,
    });

    await notificationService.createNotification({
      userId: delivery.orderId.customerId,
      type: 'RETURN_INITIATED',
      title: 'Package Return Initiated',
      message: `Package for delivery #${delivery.deliveryNumber} is being returned to origin: ${reason}`,
      payload: { deliveryId: delivery._id, reason },
    });

    return delivery;
  }

  /**
   * Completes the return to sender
   */
  async completeReturn(deliveryId, riderUser) {
    const delivery = await Delivery.findById(deliveryId).populate('orderId');
    if (!delivery) {
      throw new NotFoundError('Delivery not found');
    }

    const previousStatus = delivery.deliveryStatus;
    delivery.deliveryStatus = DELIVERY_STATUS.RETURNED;
    await delivery.save();

    await Order.findByIdAndUpdate(delivery.orderId._id, {
      orderStatus: ORDER_STATUS.RETURNED,
    });

    await OrderEvent.create({
      orderId: delivery.orderId._id,
      previousStatus,
      newStatus: DELIVERY_STATUS.RETURNED,
      actorId: riderUser._id,
      actorRole: ROLES.RIDER,
      reason: 'Package returned to sender/origin successfully',
    });

    await notificationService.createNotification({
      userId: delivery.orderId.customerId,
      type: 'RETURN_COMPLETED',
      title: 'Package Return Completed',
      message: `Package for delivery #${delivery.deliveryNumber} has been returned to sender.`,
      payload: { deliveryId: delivery._id },
    });

    return delivery;
  }
}

module.exports = new DeliveryFailureService();
