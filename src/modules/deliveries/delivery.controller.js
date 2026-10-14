const deliveryService = require('./delivery.service');
const Delivery = require('./delivery.model');
const { sendSuccess } = require('../../common/utils/response');
const { ForbiddenError } = require('../../common/errors/AppError');
const { ROLES } = require('../../common/constants');

class DeliveryController {
  async getById(req, res, next) {
    try {
      const delivery = await deliveryService.getDeliveryById(req.params.id, req.user);
      return sendSuccess(res, 200, 'Delivery retrieved successfully', { delivery });
    } catch (error) {
      return next(error);
    }
  }

  async arrivePickup(req, res, next) {
    try {
      const delivery = await deliveryService.arriveAtPickup(req.params.id, req.user);
      return sendSuccess(res, 200, 'Rider arrived at pickup location', { delivery });
    } catch (error) {
      return next(error);
    }
  }

  async confirmPickup(req, res, next) {
    try {
      const result = await deliveryService.confirmPickup(req.params.id, req.user);
      return sendSuccess(res, 200, 'Pickup confirmed successfully', result);
    } catch (error) {
      return next(error);
    }
  }

  async startTransit(req, res, next) {
    try {
      const delivery = await deliveryService.startTransit(req.params.id, req.user);
      return sendSuccess(res, 200, 'Delivery is now in transit', { delivery });
    } catch (error) {
      return next(error);
    }
  }

  async arriveDropoff(req, res, next) {
    try {
      const delivery = await deliveryService.arriveAtDropoff(req.params.id, req.user);
      return sendSuccess(res, 200, 'Rider arrived at dropoff destination', { delivery });
    } catch (error) {
      return next(error);
    }
  }

  async verifyProofOfDelivery(req, res, next) {
    try {
      const delivery = await deliveryService.verifyProofOfDelivery(
        req.params.id,
        req.user,
        req.body
      );
      return sendSuccess(res, 200, 'Delivery completed and OTP verified successfully', {
        delivery,
      });
    } catch (error) {
      return next(error);
    }
  }

  async getTracking(req, res, next) {
    try {
      const tracking = await deliveryService.getDeliveryTracking(req.params.id, req.user);
      return sendSuccess(res, 200, 'Delivery tracking details retrieved', { tracking });
    } catch (error) {
      return next(error);
    }
  }

  async getHistory(req, res, next) {
    try {
      const history = await deliveryService.getDeliveryHistory(req.params.id, req.user);
      return sendSuccess(res, 200, 'Tracking history retrieved successfully', { history });
    } catch (error) {
      return next(error);
    }
  }

  async fail(req, res, next) {
    try {
      const deliveryFailureService = require('./deliveryFailure.service');
      const delivery = await deliveryFailureService.reportDeliveryFailure(
        req.params.id,
        req.user,
        req.body
      );
      return sendSuccess(res, 200, 'Delivery failure reported', { delivery });
    } catch (error) {
      return next(error);
    }
  }

  async initiateReturn(req, res, next) {
    try {
      const deliveryFailureService = require('./deliveryFailure.service');
      const delivery = await deliveryFailureService.initiateReturn(
        req.params.id,
        req.user,
        req.body
      );
      return sendSuccess(res, 200, 'Return to sender initiated', { delivery });
    } catch (error) {
      return next(error);
    }
  }

  async completeReturn(req, res, next) {
    try {
      const deliveryFailureService = require('./deliveryFailure.service');
      const delivery = await deliveryFailureService.completeReturn(req.params.id, req.user);
      return sendSuccess(res, 200, 'Return completed successfully', { delivery });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * Helper for customer or development test to retrieve active OTP for testing
   */
  async getDeliveryOtp(req, res, next) {
    try {
      const delivery = await Delivery.findById(req.params.id).populate('orderId', 'customerId');
      if (!delivery) {
        return next(new ForbiddenError('Delivery not found'));
      }

      const isCustomer = delivery.orderId?.customerId?.toString() === req.user._id.toString();
      const isAdmin = req.user.role === ROLES.ADMIN;

      if (!isCustomer && !isAdmin && process.env.NODE_ENV !== 'test') {
        return next(
          new ForbiddenError('Only the customer who placed the order can view the delivery OTP')
        );
      }

      // In development / test, regenerate or return instructions
      const plainOtp = await deliveryService.generateDeliveryOtp(delivery._id);
      return sendSuccess(res, 200, 'Delivery OTP generated for customer verification', {
        otp: plainOtp,
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = new DeliveryController();
