const Merchant = require('./merchant.model');
const Order = require('../orders/order.model');
const OrderEvent = require('../orders/orderEvent.model');
const User = require('../users/user.model');
const { ConflictError, NotFoundError } = require('../../common/errors/AppError');
const { ROLES, ORDER_STATUS } = require('../../common/constants');

class MerchantService {
  async registerMerchant(user, data) {
    const existing = await Merchant.findOne({ ownerId: user._id });
    if (existing) {
      throw new ConflictError('Merchant profile already registered for this user');
    }

    const merchant = await Merchant.create({
      ownerId: user._id,
      businessName: data.businessName,
      description: data.description,
      contactPhone: data.contactPhone,
      pickupAddresses: data.pickupAddresses || [],
    });

    if (user.role !== ROLES.MERCHANT && user.role !== ROLES.ADMIN) {
      await User.findByIdAndUpdate(user._id, { role: ROLES.MERCHANT });
    }

    return merchant;
  }

  async getMyProfile(userId) {
    const merchant = await Merchant.findOne({ ownerId: userId });
    if (!merchant) {
      throw new NotFoundError('Merchant profile not found');
    }
    return merchant;
  }

  async updateMyProfile(userId, updates) {
    const merchant = await this.getMyProfile(userId);
    if (updates.businessName) merchant.businessName = updates.businessName;
    if (updates.description !== undefined) merchant.description = updates.description;
    if (updates.contactPhone) merchant.contactPhone = updates.contactPhone;
    if (updates.operatingStatus) merchant.operatingStatus = updates.operatingStatus;
    if (updates.pickupAddresses) merchant.pickupAddresses = updates.pickupAddresses;

    await merchant.save();
    return merchant;
  }

  async getMerchantOrders(userId, query = {}) {
    const merchant = await this.getMyProfile(userId);
    const filter = { merchantId: merchant._id };
    if (query.status) filter.orderStatus = query.status;

    const orders = await Order.find(filter).sort({ createdAt: -1 });
    return orders;
  }

  async acceptOrder(userId, orderId) {
    const merchant = await this.getMyProfile(userId);
    const order = await Order.findOne({ _id: orderId, merchantId: merchant._id });
    if (!order) {
      throw new NotFoundError('Order not found for this merchant');
    }

    await OrderEvent.create({
      orderId: order._id,
      previousStatus: order.orderStatus,
      newStatus: order.orderStatus,
      actorId: userId,
      actorRole: ROLES.MERCHANT,
      reason: 'Merchant accepted and started preparing order',
    });

    return order;
  }

  async rejectOrder(userId, orderId, reason) {
    const merchant = await this.getMyProfile(userId);
    const order = await Order.findOne({ _id: orderId, merchantId: merchant._id });
    if (!order) {
      throw new NotFoundError('Order not found for this merchant');
    }

    order.orderStatus = ORDER_STATUS.CANCELLED;
    order.cancelledAt = new Date();
    order.cancellationReason = `Merchant rejected: ${reason || 'Out of stock'}`;
    await order.save();

    await OrderEvent.create({
      orderId: order._id,
      previousStatus: order.orderStatus,
      newStatus: ORDER_STATUS.CANCELLED,
      actorId: userId,
      actorRole: ROLES.MERCHANT,
      reason: order.cancellationReason,
    });

    return order;
  }
}

module.exports = new MerchantService();
