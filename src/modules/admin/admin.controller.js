const analyticsService = require('../analytics/analytics.service');
const Order = require('../orders/order.model');
const Delivery = require('../deliveries/delivery.model');
const Merchant = require('../merchants/merchant.model');
const User = require('../users/user.model');
const AuditLog = require('../audit/auditLog.model');
const { sendSuccess } = require('../../common/utils/response');
const { NotFoundError, BadRequestError } = require('../../common/errors/AppError');
const { ACCOUNT_STATUS, ROLES } = require('../../common/constants');

class AdminController {
  async getDashboard(req, res, next) {
    try {
      const data = await analyticsService.getDashboardMetrics();
      return sendSuccess(res, 200, 'Admin dashboard metrics retrieved', data);
    } catch (error) {
      return next(error);
    }
  }

  async listOrders(req, res, next) {
    try {
      const page = Math.max(1, parseInt(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
      const skip = (page - 1) * limit;

      const filter = {};
      if (req.query.status) filter.orderStatus = req.query.status;
      if (req.query.orderType) filter.orderType = req.query.orderType;

      const [orders, total] = await Promise.all([
        Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        Order.countDocuments(filter),
      ]);

      return sendSuccess(
        res,
        200,
        'Admin orders retrieved',
        { orders },
        { page, limit, total, totalPages: Math.ceil(total / limit) }
      );
    } catch (error) {
      return next(error);
    }
  }

  async listDeliveries(req, res, next) {
    try {
      const page = Math.max(1, parseInt(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
      const skip = (page - 1) * limit;

      const filter = {};
      if (req.query.status) filter.deliveryStatus = req.query.status;
      if (req.query.manualRequired === 'true') filter.manualAssignmentRequired = true;

      const [deliveries, total] = await Promise.all([
        Delivery.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        Delivery.countDocuments(filter),
      ]);

      return sendSuccess(
        res,
        200,
        'Admin deliveries retrieved',
        { deliveries },
        { page, limit, total, totalPages: Math.ceil(total / limit) }
      );
    } catch (error) {
      return next(error);
    }
  }

  async listMerchants(req, res, next) {
    try {
      const page = Math.max(1, parseInt(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
      const skip = (page - 1) * limit;

      const filter = {};
      if (req.query.verificationStatus) filter.verificationStatus = req.query.verificationStatus;

      const [merchants, total] = await Promise.all([
        Merchant.find(filter)
          .populate('ownerId', 'name email phone')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Merchant.countDocuments(filter),
      ]);

      return sendSuccess(
        res,
        200,
        'Merchants retrieved',
        { merchants },
        { page, limit, total, totalPages: Math.ceil(total / limit) }
      );
    } catch (error) {
      return next(error);
    }
  }

  async updateMerchantVerification(req, res, next) {
    try {
      const { verificationStatus } = req.body;
      const merchant = await Merchant.findById(req.params.id);
      if (!merchant) {
        throw new NotFoundError('Merchant not found');
      }

      merchant.verificationStatus = verificationStatus;
      await merchant.save();

      await AuditLog.create({
        actorId: req.user._id,
        actorRole: ROLES.ADMIN,
        action: 'UPDATE_MERCHANT_VERIFICATION',
        entityType: 'MERCHANT',
        entityId: merchant._id.toString(),
        requestId: req.id,
        safeMetadata: { newStatus: verificationStatus },
      });

      return sendSuccess(res, 200, `Merchant verification updated to '${verificationStatus}'`, {
        merchant,
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateUserStatus(req, res, next) {
    try {
      const { accountStatus } = req.body;
      if (!Object.values(ACCOUNT_STATUS).includes(accountStatus)) {
        throw new BadRequestError('Invalid account status');
      }

      const user = await User.findById(req.params.id);
      if (!user) {
        throw new NotFoundError('User not found');
      }

      user.accountStatus = accountStatus;
      await user.save();

      await AuditLog.create({
        actorId: req.user._id,
        actorRole: ROLES.ADMIN,
        action: 'UPDATE_USER_STATUS',
        entityType: 'USER',
        entityId: user._id.toString(),
        requestId: req.id,
        safeMetadata: { newStatus: accountStatus },
      });

      return sendSuccess(res, 200, `User account status updated to '${accountStatus}'`, { user });
    } catch (error) {
      return next(error);
    }
  }

  async getAnalytics(req, res, next) {
    try {
      const data = await analyticsService.getPerformanceMetrics(req.query);
      return sendSuccess(res, 200, 'Performance analytics retrieved', data);
    } catch (error) {
      return next(error);
    }
  }

  async listAuditLogs(req, res, next) {
    try {
      const page = Math.max(1, parseInt(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
      const skip = (page - 1) * limit;

      const filter = {};
      if (req.query.entityType) filter.entityType = req.query.entityType;
      if (req.query.action) filter.action = req.query.action;

      const [logs, total] = await Promise.all([
        AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        AuditLog.countDocuments(filter),
      ]);

      return sendSuccess(
        res,
        200,
        'Audit logs retrieved',
        { logs },
        { page, limit, total, totalPages: Math.ceil(total / limit) }
      );
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = new AdminController();
