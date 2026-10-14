const crypto = require('crypto');
const Delivery = require('../deliveries/delivery.model');
const DeliveryOffer = require('./deliveryOffer.model');
const Rider = require('../riders/rider.model');
const Order = require('../orders/order.model');
const OrderEvent = require('../orders/orderEvent.model');
const {
  calculateStraightLineDistance,
  estimateTravelDuration,
} = require('../../common/utils/distance');
const {
  DELIVERY_STATUS,
  OFFER_STATUS,
  ORDER_STATUS,
  RIDER_AVAILABILITY_STATUS,
  RIDER_VERIFICATION_STATUS,
  ROLES,
} = require('../../common/constants');
const {
  NotFoundError,
  ConflictError,
  BadRequestError,
  ForbiddenError,
} = require('../../common/errors/AppError');
const env = require('../../config/env');

class DispatchService {
  /**
   * Dispatches an order: ensures delivery document exists and kicks off candidate search
   */
  async dispatchOrder(orderId, user) {
    const order = await Order.findById(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    if (user.role !== ROLES.ADMIN && order.customerId.toString() !== user._id.toString()) {
      throw new ForbiddenError('Unauthorized to dispatch this order');
    }

    if (order.orderStatus === ORDER_STATUS.CANCELLED) {
      throw new ConflictError('Cannot dispatch a cancelled order');
    }

    // Check if delivery already exists for this order
    let delivery = await Delivery.findOne({ orderId: order._id });

    if (!delivery) {
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
      const deliveryNumber = `DEL-${dateStr}-${randomHex}`;

      try {
        delivery = await Delivery.create({
          deliveryNumber,
          orderId: order._id,
          pickupLocationSnapshot: {
            recipientName: order.pickupAddressSnapshot.recipientName,
            recipientPhone: order.pickupAddressSnapshot.recipientPhone,
            addressLine1: order.pickupAddressSnapshot.addressLine1,
            locality: order.pickupAddressSnapshot.locality,
            city: order.pickupAddressSnapshot.city,
            location: order.pickupAddressSnapshot.location,
            deliveryInstructions: order.pickupAddressSnapshot.deliveryInstructions,
          },
          dropLocationSnapshot: {
            recipientName: order.dropAddressSnapshot.recipientName,
            recipientPhone: order.dropAddressSnapshot.recipientPhone,
            addressLine1: order.dropAddressSnapshot.addressLine1,
            locality: order.dropAddressSnapshot.locality,
            city: order.dropAddressSnapshot.city,
            location: order.dropAddressSnapshot.location,
            deliveryInstructions: order.dropAddressSnapshot.deliveryInstructions,
          },
          deliveryStatus: DELIVERY_STATUS.PENDING_ASSIGNMENT,
        });

        order.orderStatus = ORDER_STATUS.DISPATCHING;
        await order.save();

        await OrderEvent.create({
          orderId: order._id,
          previousStatus: ORDER_STATUS.CONFIRMED,
          newStatus: ORDER_STATUS.DISPATCHING,
          actorId: user._id,
          actorRole: user.role,
          reason: 'Order submitted to dispatch engine',
        });
      } catch (err) {
        if (err.code === 11000) {
          delivery = await Delivery.findOne({ orderId: order._id });
        } else {
          throw err;
        }
      }
    }

    // If delivery is already assigned or in progress, return existing
    if (
      delivery.deliveryStatus !== DELIVERY_STATUS.PENDING_ASSIGNMENT &&
      delivery.deliveryStatus !== DELIVERY_STATUS.OFFERED
    ) {
      return { delivery, offer: null };
    }

    // Discover candidates and create offer
    const offer = await this.findAndOfferNextCandidate(delivery._id);
    const updatedDelivery = await Delivery.findById(delivery._id);

    return { delivery: updatedDelivery, offer };
  }

  /**
   * Discovers eligible nearby riders, ranks them using the normalized scoring algorithm,
   * and creates a time-limited delivery offer for the best candidate.
   */
  async findAndOfferNextCandidate(deliveryId) {
    const delivery = await Delivery.findById(deliveryId);
    if (!delivery) {
      throw new NotFoundError('Delivery not found');
    }

    // Increment assignment attempts
    delivery.assignmentAttempts += 1;

    const maxAttempts = env.MAX_ASSIGNMENT_ATTEMPTS || 5;
    if (delivery.assignmentAttempts > maxAttempts) {
      delivery.deliveryStatus = DELIVERY_STATUS.PENDING_ASSIGNMENT;
      delivery.manualAssignmentRequired = true;
      await delivery.save();
      return null;
    }

    const pickupCoords = delivery.pickupLocationSnapshot.location.coordinates;
    const maxRadiusKm = env.DISPATCH_RADIUS_KM || 5;
    const radiusInRadians = maxRadiusKm / 6371;

    // Freshness threshold: riders must have updated location recently
    const maxAgeSeconds = env.RIDER_LOCATION_MAX_AGE_SECONDS || 120;
    const freshThreshold = new Date(Date.now() - maxAgeSeconds * 1000);

    // Riders already offered or rejected for this delivery
    const priorOffers = await DeliveryOffer.find({
      deliveryId: delivery._id,
      offerStatus: { $in: [OFFER_STATUS.REJECTED, OFFER_STATUS.EXPIRED, OFFER_STATUS.PENDING] },
    });
    const excludedRiderIds = priorOffers.map((o) => o.riderId);

    // Query available, approved nearby riders with capacity
    const candidates = await Rider.find({
      _id: { $nin: excludedRiderIds },
      verificationStatus: RIDER_VERIFICATION_STATUS.APPROVED,
      availabilityStatus: RIDER_AVAILABILITY_STATUS.ONLINE,
      lastLocationAt: { $gte: freshThreshold },
      currentLocation: {
        $geoWithin: {
          $centerSphere: [pickupCoords, radiusInRadians],
        },
      },
      $expr: { $lt: ['$activeDeliveryCount', '$maximumConcurrentDeliveries'] },
    });

    if (candidates.length === 0) {
      // No nearby riders found
      delivery.manualAssignmentRequired = true;
      await delivery.save();
      return null;
    }

    // 12.2 Candidate Ranking Algorithm:
    // Score formula: (0.50 * normDistance) + (0.30 * workload) + (0.20 * ratingPenalty)
    // Lower score is strictly better!
    const scoredCandidates = candidates.map((rider) => {
      const riderCoords = rider.currentLocation.coordinates;
      const { meters: distanceMeters } = calculateStraightLineDistance(riderCoords, pickupCoords);
      const estimatedEta = estimateTravelDuration(distanceMeters, rider.vehicleType);

      // Normalized distance (0 to 1) based on dispatch radius
      const normDistance = Math.min(distanceMeters / (maxRadiusKm * 1000), 1.0);

      // Workload factor (0 to 1)
      const workload = rider.activeDeliveryCount / rider.maximumConcurrentDeliveries;

      // Rating penalty: a 5.0 rating gives penalty 0.0, a 1.0 rating gives penalty 1.0
      const ratingPenalty = Math.max(0, (5.0 - (rider.rating || 5.0)) / 4.0);

      const compositeScore = Number(
        (0.5 * normDistance + 0.3 * workload + 0.2 * ratingPenalty).toFixed(4)
      );

      return {
        rider,
        distanceMeters,
        estimatedEta,
        score: compositeScore,
      };
    });

    // Sort ascending by score; tie-break deterministically by rider _id string
    scoredCandidates.sort((a, b) => {
      if (a.score !== b.score) return a.score - b.score;
      return a.rider._id.toString().localeCompare(b.rider._id.toString());
    });

    const best = scoredCandidates[0];
    const ttlSeconds = env.RIDER_OFFER_TTL_SECONDS || 30;
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);

    const offer = await DeliveryOffer.create({
      deliveryId: delivery._id,
      riderId: best.rider._id,
      offerStatus: OFFER_STATUS.PENDING,
      offeredAt: new Date(),
      expiresAt,
      attemptNumber: delivery.assignmentAttempts,
      distanceToPickupMeters: best.distanceMeters,
      estimatedPickupEtaSeconds: best.estimatedEta,
      score: best.score,
    });

    delivery.deliveryStatus = DELIVERY_STATUS.OFFERED;
    delivery.currentOfferId = offer._id;
    await delivery.save();

    return offer;
  }

  /**
   * Rider accepts an exclusive delivery offer (concurrency-safe atomic updates)
   */
  async acceptOffer(deliveryId, riderUserId) {
    const rider = await Rider.findOne({ userId: riderUserId });
    if (!rider) {
      throw new NotFoundError('Rider profile not found');
    }

    // 1. Atomic offer claim
    const offer = await DeliveryOffer.findOneAndUpdate(
      {
        deliveryId,
        riderId: rider._id,
        offerStatus: OFFER_STATUS.PENDING,
        expiresAt: { $gt: new Date() },
      },
      {
        $set: {
          offerStatus: OFFER_STATUS.ACCEPTED,
          respondedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!offer) {
      throw new ConflictError(
        'Delivery offer is no longer valid, expired, or was already responded to'
      );
    }

    // 2. Atomic delivery status transition
    const delivery = await Delivery.findOneAndUpdate(
      {
        _id: deliveryId,
        deliveryStatus: DELIVERY_STATUS.OFFERED,
      },
      {
        $set: {
          deliveryStatus: DELIVERY_STATUS.ACCEPTED,
          riderId: rider._id,
          acceptedAt: new Date(),
          assignedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!delivery) {
      // Rollback offer status if delivery was concurrently modified
      await DeliveryOffer.findByIdAndUpdate(offer._id, { offerStatus: OFFER_STATUS.EXPIRED });
      throw new ConflictError('Delivery state conflict: delivery is no longer available');
    }

    // 3. Atomically increment rider activeDeliveryCount
    await Rider.findByIdAndUpdate(rider._id, { $inc: { activeDeliveryCount: 1 } });

    // 4. Update Order status
    await Order.findByIdAndUpdate(delivery.orderId, {
      orderStatus: ORDER_STATUS.ASSIGNED,
    });

    // 5. Record timeline event
    await OrderEvent.create({
      orderId: delivery.orderId,
      previousStatus: ORDER_STATUS.DISPATCHING,
      newStatus: ORDER_STATUS.ASSIGNED,
      actorId: riderUserId,
      actorRole: ROLES.RIDER,
      reason: 'Rider accepted delivery offer',
      metadata: { riderId: rider._id },
    });

    return { delivery, offer };
  }

  /**
   * Rider rejects an exclusive delivery offer -> triggers next candidate discovery
   */
  async rejectOffer(deliveryId, riderUserId, reason) {
    const rider = await Rider.findOne({ userId: riderUserId });
    if (!rider) {
      throw new NotFoundError('Rider profile not found');
    }

    const offer = await DeliveryOffer.findOneAndUpdate(
      {
        deliveryId,
        riderId: rider._id,
        offerStatus: OFFER_STATUS.PENDING,
      },
      {
        $set: {
          offerStatus: OFFER_STATUS.REJECTED,
          respondedAt: new Date(),
          rejectionReason: reason || 'Rider declined delivery offer',
        },
      },
      { new: true }
    );

    if (!offer) {
      return { success: true, message: 'No active pending offer found to reject' };
    }

    // Trigger next candidate discovery asynchronously
    const nextOffer = await this.findAndOfferNextCandidate(deliveryId);

    return { success: true, rejectedOffer: offer, nextOffer };
  }

  /**
   * Manual admin reassignment workflow
   */
  async reassignDelivery(deliveryId, targetRiderId, adminUser) {
    const delivery = await Delivery.findById(deliveryId);
    if (!delivery) {
      throw new NotFoundError('Delivery not found');
    }

    const targetRider = await Rider.findById(targetRiderId);
    if (!targetRider) {
      throw new NotFoundError('Target rider not found');
    }

    if (targetRider.verificationStatus !== RIDER_VERIFICATION_STATUS.APPROVED) {
      throw new BadRequestError('Target rider is not approved');
    }

    // If previously assigned to another rider, decrement that rider's active count
    if (delivery.riderId && delivery.riderId.toString() !== targetRiderId.toString()) {
      await Rider.findByIdAndUpdate(delivery.riderId, { $inc: { activeDeliveryCount: -1 } });
    }

    // Cancel any pending offers for this delivery
    await DeliveryOffer.updateMany(
      { deliveryId: delivery._id, offerStatus: OFFER_STATUS.PENDING },
      { $set: { offerStatus: OFFER_STATUS.CANCELLED } }
    );

    delivery.riderId = targetRider._id;
    delivery.deliveryStatus = DELIVERY_STATUS.ACCEPTED;
    delivery.assignedAt = new Date();
    delivery.manualAssignmentRequired = false;
    await delivery.save();

    await Rider.findByIdAndUpdate(targetRider._id, { $inc: { activeDeliveryCount: 1 } });

    await Order.findByIdAndUpdate(delivery.orderId, {
      orderStatus: ORDER_STATUS.ASSIGNED,
    });

    await OrderEvent.create({
      orderId: delivery.orderId,
      previousStatus: delivery.deliveryStatus,
      newStatus: ORDER_STATUS.ASSIGNED,
      actorId: adminUser._id,
      actorRole: ROLES.ADMIN,
      reason: 'Manual reassignment by administrator',
      metadata: { targetRiderId: targetRider._id },
    });

    return delivery;
  }

  async getDeliveryOffers(deliveryId, user) {
    const delivery = await Delivery.findById(deliveryId);
    if (!delivery) {
      throw new NotFoundError('Delivery not found');
    }

    const filter = { deliveryId };
    if (user.role === ROLES.RIDER) {
      const rider = await Rider.findOne({ userId: user._id });
      if (!rider) throw new NotFoundError('Rider profile not found');
      filter.riderId = rider._id;
    }

    const offers = await DeliveryOffer.find(filter).sort({ createdAt: -1 });
    return offers;
  }
}

module.exports = new DispatchService();
