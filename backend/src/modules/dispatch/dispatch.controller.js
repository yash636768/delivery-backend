const dispatchService = require('./dispatch.service');
const { sendSuccess } = require('../../common/utils/response');

class DispatchController {
  async dispatch(req, res, next) {
    try {
      const result = await dispatchService.dispatchOrder(req.params.id, req.user);
      return sendSuccess(res, 200, 'Order submitted to dispatch engine', result);
    } catch (error) {
      return next(error);
    }
  }

  async getOffers(req, res, next) {
    try {
      const offers = await dispatchService.getDeliveryOffers(req.params.id, req.user);
      return sendSuccess(res, 200, 'Delivery offers retrieved', { offers });
    } catch (error) {
      return next(error);
    }
  }

  async accept(req, res, next) {
    try {
      const result = await dispatchService.acceptOffer(req.params.id, req.user._id);
      return sendSuccess(res, 200, 'Delivery offer accepted successfully', result);
    } catch (error) {
      return next(error);
    }
  }

  async reject(req, res, next) {
    try {
      const result = await dispatchService.rejectOffer(
        req.params.id,
        req.user._id,
        req.body?.reason
      );
      return sendSuccess(res, 200, 'Delivery offer rejected', result);
    } catch (error) {
      return next(error);
    }
  }

  async reassign(req, res, next) {
    try {
      const delivery = await dispatchService.reassignDelivery(
        req.params.id,
        req.body.targetRiderId,
        req.user
      );
      return sendSuccess(res, 200, 'Delivery manually reassigned by admin', { delivery });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = new DispatchController();
