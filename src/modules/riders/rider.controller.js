const riderService = require('./rider.service');
const { sendSuccess } = require('../../common/utils/response');

class RiderController {
  async register(req, res, next) {
    try {
      const rider = await riderService.registerRider(req.user, req.body);
      return sendSuccess(res, 201, 'Rider profile registered successfully. Awaiting approval.', {
        rider,
      });
    } catch (error) {
      return next(error);
    }
  }

  async getMe(req, res, next) {
    try {
      const rider = await riderService.getMyProfile(req.user._id);
      return sendSuccess(res, 200, 'Rider profile retrieved successfully', { rider });
    } catch (error) {
      return next(error);
    }
  }

  async updateMe(req, res, next) {
    try {
      const rider = await riderService.updateMyProfile(req.user._id, req.body);
      return sendSuccess(res, 200, 'Rider profile updated successfully', { rider });
    } catch (error) {
      return next(error);
    }
  }

  async updateAvailability(req, res, next) {
    try {
      const rider = await riderService.updateAvailability(
        req.user._id,
        req.body.availabilityStatus
      );
      return sendSuccess(res, 200, `Rider availability updated to '${rider.availabilityStatus}'`, {
        availabilityStatus: rider.availabilityStatus,
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateLocation(req, res, next) {
    try {
      const result = await riderService.updateLocation(req.user._id, req.body);
      return sendSuccess(res, 200, 'Rider location updated successfully', result);
    } catch (error) {
      return next(error);
    }
  }

  async adminList(req, res, next) {
    try {
      const result = await riderService.adminListRiders(req.query);
      return sendSuccess(
        res,
        200,
        'Riders retrieved successfully',
        { riders: result.riders },
        result.pagination
      );
    } catch (error) {
      return next(error);
    }
  }

  async adminGet(req, res, next) {
    try {
      const rider = await riderService.adminGetRider(req.params.id);
      return sendSuccess(res, 200, 'Rider retrieved successfully', { rider });
    } catch (error) {
      return next(error);
    }
  }

  async adminUpdateVerification(req, res, next) {
    try {
      const rider = await riderService.adminUpdateVerification(req.params.id, req.body);
      return sendSuccess(res, 200, `Rider verification updated to '${rider.verificationStatus}'`, {
        rider,
      });
    } catch (error) {
      return next(error);
    }
  }

  async adminUpdateStatus(req, res, next) {
    try {
      const rider = await riderService.adminUpdateRiderStatus(req.params.id, req.body);
      return sendSuccess(res, 200, 'Rider status updated successfully', { rider });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = new RiderController();
