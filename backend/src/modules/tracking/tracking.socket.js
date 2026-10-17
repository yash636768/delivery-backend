const Delivery = require('../deliveries/delivery.model');
const Rider = require('../riders/rider.model');
const RiderLocationHistory = require('../riders/riderLocationHistory.model');
const {
  calculateStraightLineDistance,
  estimateArrivalTime,
} = require('../../common/utils/distance');
const { ROLES, DELIVERY_STATUS } = require('../../common/constants');
const logger = require('../../config/logger');

const registerTrackingSocketHandlers = (io) => {
  io.on('connection', (socket) => {
    const user = socket.user;

    // Delivery tracking room subscription with strict authorization
    socket.on('delivery:subscribe', async (data) => {
      try {
        const deliveryId = typeof data === 'string' ? data : data?.deliveryId;
        if (!deliveryId) {
          return socket.emit('error', { message: 'deliveryId is required to subscribe' });
        }

        const delivery = await Delivery.findById(deliveryId).populate('orderId', 'customerId');
        if (!delivery) {
          return socket.emit('error', { message: 'Delivery not found' });
        }

        // Authorization check: Customer, Assigned Rider, or Admin
        const isCustomer = delivery.orderId?.customerId?.toString() === user.id;
        let isAssignedRider = false;
        if (delivery.riderId && user.role === ROLES.RIDER) {
          const rider = await Rider.findOne({ userId: user.id });
          if (rider && rider._id.toString() === delivery.riderId.toString()) {
            isAssignedRider = true;
          }
        }
        const isAdmin = user.role === ROLES.ADMIN;

        if (!isCustomer && !isAssignedRider && !isAdmin) {
          logger.warn(
            { userId: user.id, deliveryId },
            'Unauthorized socket room subscription attempt'
          );
          return socket.emit('error', {
            message: 'Unauthorized to join tracking room for this delivery',
          });
        }

        const room = `delivery:${delivery._id}`;
        socket.join(room);
        logger.info({ userId: user.id, room }, 'Socket subscribed to delivery tracking room');

        socket.emit('delivery:subscribed', {
          deliveryId: delivery._id,
          deliveryStatus: delivery.deliveryStatus,
        });
      } catch (err) {
        logger.error({ err }, 'Error in delivery:subscribe socket handler');
        socket.emit('error', { message: 'Failed to subscribe to tracking room' });
      }
    });

    // Unsubscribe handler
    socket.on('delivery:unsubscribe', (data) => {
      const deliveryId = typeof data === 'string' ? data : data?.deliveryId;
      if (deliveryId) {
        socket.leave(`delivery:${deliveryId}`);
      }
    });

    // Rider live location update over Socket.IO
    socket.on('rider:location', async (data) => {
      try {
        if (user.role !== ROLES.RIDER) {
          return socket.emit('error', {
            message: 'Only authenticated riders can transmit location',
          });
        }

        const { deliveryId, coordinates, accuracyMeters, speedKmh, bearingDegrees } = data || {};
        if (!Array.isArray(coordinates) || coordinates.length !== 2) {
          return socket.emit('error', { message: 'Invalid coordinates format' });
        }

        const rider = await Rider.findOne({ userId: user.id });
        if (!rider) return;

        // Update rider location
        rider.currentLocation = { type: 'Point', coordinates };
        rider.lastLocationAt = new Date();
        await rider.save();

        if (deliveryId) {
          const delivery = await Delivery.findById(deliveryId);
          if (delivery && delivery.riderId?.toString() === rider._id.toString()) {
            // Persist location point
            await RiderLocationHistory.create({
              riderId: rider._id,
              deliveryId: delivery._id,
              location: rider.currentLocation,
              accuracyMeters,
              speedKmh,
              bearingDegrees,
              recordedAt: rider.lastLocationAt,
            });

            // Calculate updated ETA if in transit
            let eta = null;
            if (delivery.deliveryStatus === DELIVERY_STATUS.IN_PROGRESS) {
              const dropCoords = delivery.dropLocationSnapshot.location.coordinates;
              const { meters } = calculateStraightLineDistance(coordinates, dropCoords);
              eta = estimateArrivalTime(meters, rider.vehicleType);
            }

            // Broadcast to authorized subscribers in room
            io.to(`delivery:${delivery._id}`).emit('rider:location_updated', {
              deliveryId: delivery._id,
              coordinates,
              estimatedArrivalAt: eta?.estimatedArrivalAt,
              timestamp: rider.lastLocationAt,
            });
          }
        }
      } catch (err) {
        logger.error({ err }, 'Error in rider:location socket handler');
      }
    });
  });
};

module.exports = { registerTrackingSocketHandlers };
