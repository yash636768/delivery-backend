const crypto = require('crypto');
const Delivery = require('./delivery.model');
const Order = require('../orders/order.model');
const Rider = require('../riders/rider.model');
const OrderEvent = require('../orders/orderEvent.model');
const RiderLocationHistory = require('../riders/riderLocationHistory.model');
const {
  calculateStraightLineDistance,
  estimateArrivalTime,
} = require('../../common/utils/distance');
const { hashToken } = require('../../common/utils/token');
const { getIO } = require('../../config/socket');
const { DELIVERY_STATUS, ORDER_STATUS, ROLES } = require('../../common/constants');
const {
  NotFoundError,
  ForbiddenError,
  ConflictError,
  BadRequestError,
} = require('../../common/errors/AppError');

class DeliveryService {
  /**
   * Generates a 6-digit delivery OTP, stores its SHA-256 hash in Delivery document,
   * and returns the plain OTP for delivery confirmation.
   */
  async generateDeliveryOtp(deliveryId) {
    const rawOtp = crypto.randomInt(100000, 999999).toString();
    const otpHash = hashToken(rawOtp);

    await Delivery.findByIdAndUpdate(deliveryId, {
      'proofOfDelivery.otpHash': otpHash,
      'proofOfDelivery.method': 'OTP',
    });

    return rawOtp;
  }

  async getDeliveryById(deliveryId, user) {
    const delivery = await Delivery.findById(deliveryId).populate('orderId');
    if (!delivery) {
      throw new NotFoundError('Delivery not found');
    }

    // Authorization check
    if (user.role !== ROLES.ADMIN) {
      const isCustomer = delivery.orderId?.customerId?.toString() === user._id.toString();
      const isRider = delivery.riderId && user.role === ROLES.RIDER;
      if (!isCustomer && !isRider) {
        throw new ForbiddenError('Unauthorized access to delivery');
      }
    }

    return delivery;
  }

  /**
   * Rider arrives at pickup location
   */
  async arriveAtPickup(deliveryId, riderUser) {
    const delivery = await this._verifyAssignedRider(deliveryId, riderUser);

    if (delivery.deliveryStatus !== DELIVERY_STATUS.ACCEPTED) {
      if (delivery.deliveryStatus === DELIVERY_STATUS.ARRIVED_AT_PICKUP) {
        return delivery; // Idempotent
      }
      throw new ConflictError(`Cannot arrive at pickup in status '${delivery.deliveryStatus}'`);
    }

    delivery.deliveryStatus = DELIVERY_STATUS.ARRIVED_AT_PICKUP;
    delivery.arrivedAtPickupAt = new Date();
    await delivery.save();

    await this._recordTimelineAndEmit(
      delivery,
      DELIVERY_STATUS.ACCEPTED,
      DELIVERY_STATUS.ARRIVED_AT_PICKUP,
      riderUser,
      'Rider arrived at pickup location'
    );

    return delivery;
  }

  /**
   * Rider confirms pickup of the package
   */
  async confirmPickup(deliveryId, riderUser) {
    const delivery = await this._verifyAssignedRider(deliveryId, riderUser);

    const validStatuses = [DELIVERY_STATUS.ACCEPTED, DELIVERY_STATUS.ARRIVED_AT_PICKUP];
    if (!validStatuses.includes(delivery.deliveryStatus)) {
      if (
        delivery.deliveryStatus === DELIVERY_STATUS.PICKED_UP ||
        delivery.deliveryStatus === DELIVERY_STATUS.IN_PROGRESS
      ) {
        return delivery; // Idempotent
      }
      throw new ConflictError(`Cannot confirm pickup in status '${delivery.deliveryStatus}'`);
    }

    const previousStatus = delivery.deliveryStatus;
    delivery.deliveryStatus = DELIVERY_STATUS.PICKED_UP;
    delivery.pickedUpAt = new Date();

    // Generate or ensure OTP exists for delivery completion
    let plainOtp;
    if (!delivery.proofOfDelivery?.otpHash) {
      plainOtp = await this.generateDeliveryOtp(delivery._id);
    }

    await delivery.save();

    // Update order status
    await Order.findByIdAndUpdate(delivery.orderId, {
      orderStatus: ORDER_STATUS.PICKED_UP,
    });

    await this._recordTimelineAndEmit(
      delivery,
      previousStatus,
      DELIVERY_STATUS.PICKED_UP,
      riderUser,
      'Rider confirmed package pickup'
    );

    return { delivery, plainOtp };
  }

  /**
   * Rider starts transit to dropoff destination
   */
  async startTransit(deliveryId, riderUser) {
    const delivery = await this._verifyAssignedRider(deliveryId, riderUser);

    if (delivery.deliveryStatus !== DELIVERY_STATUS.PICKED_UP) {
      if (delivery.deliveryStatus === DELIVERY_STATUS.IN_PROGRESS) {
        return delivery; // Idempotent
      }
      throw new ConflictError(`Cannot start transit in status '${delivery.deliveryStatus}'`);
    }

    delivery.deliveryStatus = DELIVERY_STATUS.IN_PROGRESS;
    delivery.inTransitAt = new Date();

    // Calculate initial ETA to dropoff
    const rider = await Rider.findOne({ userId: riderUser._id });
    if (rider?.currentLocation) {
      const dropCoords = delivery.dropLocationSnapshot.location.coordinates;
      const { meters } = calculateStraightLineDistance(
        rider.currentLocation.coordinates,
        dropCoords
      );
      const { estimatedArrivalAt } = estimateArrivalTime(meters, rider.vehicleType);
      delivery.estimatedArrivalAt = estimatedArrivalAt;
    }

    await delivery.save();

    await Order.findByIdAndUpdate(delivery.orderId, {
      orderStatus: ORDER_STATUS.IN_TRANSIT,
    });

    await this._recordTimelineAndEmit(
      delivery,
      DELIVERY_STATUS.PICKED_UP,
      DELIVERY_STATUS.IN_PROGRESS,
      riderUser,
      'Package in transit to delivery destination'
    );

    return delivery;
  }

  /**
   * Rider arrives at dropoff location
   */
  async arriveAtDropoff(deliveryId, riderUser) {
    const delivery = await this._verifyAssignedRider(deliveryId, riderUser);

    if (delivery.deliveryStatus !== DELIVERY_STATUS.IN_PROGRESS) {
      if (delivery.deliveryStatus === DELIVERY_STATUS.ARRIVED_AT_DROPOFF) {
        return delivery; // Idempotent
      }
      throw new ConflictError(`Cannot arrive at dropoff in status '${delivery.deliveryStatus}'`);
    }

    delivery.deliveryStatus = DELIVERY_STATUS.ARRIVED_AT_DROPOFF;
    delivery.arrivedAtDropoffAt = new Date();
    await delivery.save();

    await this._recordTimelineAndEmit(
      delivery,
      DELIVERY_STATUS.IN_PROGRESS,
      DELIVERY_STATUS.ARRIVED_AT_DROPOFF,
      riderUser,
      'Rider arrived at customer dropoff destination'
    );

    return delivery;
  }

  /**
   * Verifies proof of delivery (hashed OTP) and closes delivery safely
   */
  async verifyProofOfDelivery(deliveryId, riderUser, { otp, recipientNotes }) {
    const delivery = await Delivery.findById(deliveryId).select('+proofOfDelivery.otpHash');
    if (!delivery) {
      throw new NotFoundError('Delivery not found');
    }

    const rider = await Rider.findOne({ userId: riderUser._id });
    if (!rider || delivery.riderId.toString() !== rider._id.toString()) {
      throw new ForbiddenError('Only the assigned rider can complete delivery');
    }

    if (delivery.deliveryStatus === DELIVERY_STATUS.DELIVERED) {
      return delivery; // Idempotent completion
    }

    const allowedPreCompletionStatuses = [
      DELIVERY_STATUS.IN_PROGRESS,
      DELIVERY_STATUS.ARRIVED_AT_DROPOFF,
    ];

    if (!allowedPreCompletionStatuses.includes(delivery.deliveryStatus)) {
      throw new ConflictError(
        `Cannot complete delivery from status '${delivery.deliveryStatus}'. Pickup and transit must be completed first.`
      );
    }

    if (!otp) {
      throw new BadRequestError('Delivery completion OTP is required');
    }

    // Verify OTP hash
    const candidateHash = hashToken(otp.trim());
    if (candidateHash !== delivery.proofOfDelivery?.otpHash) {
      throw new BadRequestError('Invalid delivery OTP provided');
    }

    const previousStatus = delivery.deliveryStatus;
    delivery.deliveryStatus = DELIVERY_STATUS.DELIVERED;
    delivery.deliveredAt = new Date();
    delivery.proofOfDelivery.completedAt = new Date();
    delivery.proofOfDelivery.recipientNotes = recipientNotes;
    delivery.proofOfDelivery.verifiedByRiderId = rider._id;
    await delivery.save();

    // Update order status
    await Order.findByIdAndUpdate(delivery.orderId, {
      orderStatus: ORDER_STATUS.DELIVERED,
    });

    // Release rider capacity atomically and increment completed deliveries
    await Rider.findByIdAndUpdate(rider._id, {
      $inc: {
        activeDeliveryCount: -1,
        totalCompletedDeliveries: 1,
      },
    });

    await this._recordTimelineAndEmit(
      delivery,
      previousStatus,
      DELIVERY_STATUS.DELIVERED,
      riderUser,
      'Delivery completed and OTP verified successfully'
    );

    return delivery;
  }

  /**
   * Retrieves tracking details (current rider position, status, ETA)
   */
  async getDeliveryTracking(deliveryId, user) {
    const delivery = await this.getDeliveryById(deliveryId, user);
    let riderLocation = null;
    let estimatedArrivalAt = delivery.estimatedArrivalAt;

    if (delivery.riderId) {
      const rider = await Rider.findById(delivery.riderId);
      if (rider && rider.currentLocation) {
        riderLocation = rider.currentLocation;

        if (delivery.deliveryStatus === DELIVERY_STATUS.IN_PROGRESS) {
          const dropCoords = delivery.dropLocationSnapshot.location.coordinates;
          const { meters } = calculateStraightLineDistance(
            rider.currentLocation.coordinates,
            dropCoords
          );
          const eta = estimateArrivalTime(meters, rider.vehicleType);
          estimatedArrivalAt = eta.estimatedArrivalAt;
        }
      }
    }

    return {
      deliveryId: delivery._id,
      deliveryNumber: delivery.deliveryNumber,
      deliveryStatus: delivery.deliveryStatus,
      riderLocation,
      estimatedArrivalAt,
      pickupLocation: delivery.pickupLocationSnapshot.location,
      dropLocation: delivery.dropLocationSnapshot.location,
    };
  }

  /**
   * Retrieves historical GPS tracking breadcrumbs for the delivery
   */
  async getDeliveryHistory(deliveryId, user) {
    await this.getDeliveryById(deliveryId, user); // checks access

    const history = await RiderLocationHistory.find({ deliveryId })
      .sort({ recordedAt: 1 })
      .limit(500)
      .lean();

    return history;
  }

  async _verifyAssignedRider(deliveryId, riderUser) {
    const delivery = await Delivery.findById(deliveryId);
    if (!delivery) {
      throw new NotFoundError('Delivery not found');
    }

    const rider = await Rider.findOne({ userId: riderUser._id });
    if (!rider) {
      throw new NotFoundError('Rider profile not found');
    }

    if (!delivery.riderId || delivery.riderId.toString() !== rider._id.toString()) {
      throw new ForbiddenError('You are not assigned to this delivery');
    }

    return delivery;
  }

  async _recordTimelineAndEmit(delivery, previousStatus, newStatus, actorUser, reason) {
    await OrderEvent.create({
      orderId: delivery.orderId,
      previousStatus,
      newStatus,
      actorId: actorUser._id,
      actorRole: actorUser.role,
      reason,
      metadata: { deliveryId: delivery._id, deliveryNumber: delivery.deliveryNumber },
    });

    try {
      const io = getIO();
      io.to(`delivery:${delivery._id}`).emit('delivery:status_changed', {
        deliveryId: delivery._id,
        deliveryNumber: delivery.deliveryNumber,
        previousStatus,
        newStatus,
        timestamp: new Date().toISOString(),
      });
    } catch (_) {
      // Socket may not be initialized in isolated unit tests
    }
  }
}

module.exports = new DeliveryService();
