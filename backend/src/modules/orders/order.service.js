const crypto = require('crypto');
const Order = require('./order.model');
const OrderEvent = require('./orderEvent.model');
const Address = require('../addresses/address.model');
const pricingService = require('../pricing/pricing.service');
const { NotFoundError, ForbiddenError, ConflictError } = require('../../common/errors/AppError');
const { ORDER_STATUS, ROLES, PAYMENT_METHOD, PAYMENT_STATUS } = require('../../common/constants');

class OrderService {
  async createOrder({
    customerId,
    orderType = 'PARCEL',
    pickupAddress,
    dropAddress,
    packageDetails,
    pricingQuoteId,
    paymentMethod = PAYMENT_METHOD.COD,
    scheduledAt,
    idempotencyKey,
    items = [],
  }) {
    // 1. Resolve and create immutable snapshots of pickup and drop addresses
    const pickupAddressSnapshot = await this._resolveAddressSnapshot(pickupAddress, customerId);
    const dropAddressSnapshot = await this._resolveAddressSnapshot(dropAddress, customerId);

    // 2. Pricing calculation (never trust client amounts)
    let pricingQuote;
    if (pricingQuoteId) {
      pricingQuote = await pricingService.validateAndLockQuote(pricingQuoteId, customerId);
    } else {
      pricingQuote = await pricingService.calculateQuote({
        customerId,
        origin: pickupAddressSnapshot.location.coordinates,
        destination: dropAddressSnapshot.location.coordinates,
        packageWeightGrams: packageDetails.weightGrams,
      });
      // Lock newly generated quote
      pricingQuote.isUsed = true;
      await pricingQuote.save();
    }

    const breakdown = pricingQuote.breakdown;
    const deliveryFee = breakdown.totalMinorUnits;

    // Calculate items subtotal if present
    const itemsSubtotal = items.reduce(
      (sum, item) => sum + (item.priceMinorUnits || 0) * (item.quantity || 1),
      0
    );

    const subtotal = itemsSubtotal + breakdown.subtotalMinorUnits;
    const tax = breakdown.taxMinorUnits;
    const discount = breakdown.discountMinorUnits || 0;
    const totalAmount = subtotal + tax - discount;

    // 3. Generate unique orderNumber
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
    const orderNumber = `ORD-${dateStr}-${randomHex}`;

    // 4. Initial status determination
    const initialStatus = ORDER_STATUS.CONFIRMED;

    const order = await Order.create({
      orderNumber,
      customerId,
      orderType,
      pickupAddressSnapshot,
      dropAddressSnapshot,
      items,
      packageDetails,
      pricingQuoteId: pricingQuote.quoteId,
      pricingBreakdown: breakdown,
      currency: pricingQuote.currency,
      subtotal,
      deliveryFee,
      discount,
      tax,
      totalAmount,
      paymentMethod,
      paymentStatus:
        paymentMethod === PAYMENT_METHOD.COD ? PAYMENT_STATUS.PENDING : PAYMENT_STATUS.PENDING,
      orderStatus: initialStatus,
      confirmedAt: new Date(),
      scheduledAt: scheduledAt ? new Date(scheduledAt) : undefined,
      idempotencyKey,
    });

    // 5. Record initial timeline event
    await OrderEvent.create({
      orderId: order._id,
      previousStatus: null,
      newStatus: initialStatus,
      actorId: customerId,
      actorRole: ROLES.CUSTOMER,
      reason: 'Order created and confirmed',
      metadata: { orderNumber },
    });

    return order;
  }

  async confirmOrder(orderId, user, paymentMethod) {
    const order = await Order.findById(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    if (user.role !== ROLES.ADMIN && order.customerId.toString() !== user._id.toString()) {
      throw new ForbiddenError('Unauthorized to confirm this order');
    }

    if (
      order.orderStatus !== ORDER_STATUS.DRAFT &&
      order.orderStatus !== ORDER_STATUS.PENDING_CONFIRMATION
    ) {
      if (order.orderStatus === ORDER_STATUS.CONFIRMED) {
        return order; // Idempotent
      }
      throw new ConflictError(`Cannot confirm order in status '${order.orderStatus}'`);
    }

    const previousStatus = order.orderStatus;
    order.orderStatus = ORDER_STATUS.CONFIRMED;
    order.confirmedAt = new Date();
    if (paymentMethod) {
      order.paymentMethod = paymentMethod;
    }
    await order.save();

    await OrderEvent.create({
      orderId: order._id,
      previousStatus,
      newStatus: ORDER_STATUS.CONFIRMED,
      actorId: user._id,
      actorRole: user.role,
      reason: 'Order confirmed by customer',
    });

    return order;
  }

  async cancelOrder(orderId, user, reason) {
    const order = await Order.findById(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    if (user.role !== ROLES.ADMIN && order.customerId.toString() !== user._id.toString()) {
      throw new ForbiddenError('Unauthorized to cancel this order');
    }

    // Cancellation eligibility check
    const nonCancellableStatuses = [
      ORDER_STATUS.PICKED_UP,
      ORDER_STATUS.IN_TRANSIT,
      ORDER_STATUS.DELIVERED,
      ORDER_STATUS.CANCELLED,
      ORDER_STATUS.FAILED,
      ORDER_STATUS.RETURN_REQUIRED,
      ORDER_STATUS.RETURNED,
    ];

    if (nonCancellableStatuses.includes(order.orderStatus)) {
      if (order.orderStatus === ORDER_STATUS.CANCELLED) {
        return order; // Idempotent
      }
      throw new ConflictError(
        `Order cannot be cancelled in status '${order.orderStatus}'. Please initiate a return or contact support.`
      );
    }

    const previousStatus = order.orderStatus;
    order.orderStatus = ORDER_STATUS.CANCELLED;
    order.cancelledAt = new Date();
    order.cancellationReason = reason;
    await order.save();

    await OrderEvent.create({
      orderId: order._id,
      previousStatus,
      newStatus: ORDER_STATUS.CANCELLED,
      actorId: user._id,
      actorRole: user.role,
      reason,
    });

    return order;
  }

  async getOrderById(orderId, user) {
    const order = await Order.findById(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    if (user.role !== ROLES.ADMIN && order.customerId.toString() !== user._id.toString()) {
      throw new ForbiddenError('Unauthorized to access this order');
    }

    return order;
  }

  async getOrderByNumber(orderNumber, user) {
    const order = await Order.findOne({ orderNumber });
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    if (user.role !== ROLES.ADMIN && order.customerId.toString() !== user._id.toString()) {
      throw new ForbiddenError('Unauthorized to access this order');
    }

    return order;
  }

  async listOrders(user, query) {
    const filter = {};

    if (user.role === ROLES.CUSTOMER) {
      filter.customerId = user._id;
    } else if (user.role === ROLES.MERCHANT) {
      filter.merchantId = user._id;
    }

    if (query.status) {
      filter.orderStatus = query.status;
    }
    if (query.orderType) {
      filter.orderType = query.orderType;
    }
    if (query.startDate || query.endDate) {
      filter.createdAt = {};
      if (query.startDate) filter.createdAt.$gte = new Date(query.startDate);
      if (query.endDate) filter.createdAt.$lte = new Date(query.endDate);
    }

    const page = Math.max(1, parseInt(query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 20));
    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Order.countDocuments(filter),
    ]);

    return {
      orders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getOrderTimeline(orderId, user) {
    await this.getOrderById(orderId, user); // checks access
    const events = await OrderEvent.find({ orderId }).sort({ timestamp: 1 }).lean();
    return events;
  }

  async _resolveAddressSnapshot(addressInput, customerId) {
    if (addressInput.addressId) {
      const addressDoc = await Address.findById(addressInput.addressId);
      if (!addressDoc) {
        throw new NotFoundError(`Saved address ID '${addressInput.addressId}' not found`);
      }
      if (addressDoc.userId.toString() !== customerId.toString()) {
        throw new ForbiddenError('Address belongs to another user');
      }
      return {
        recipientName: addressDoc.recipientName,
        recipientPhone: addressDoc.recipientPhone,
        addressLine1: addressDoc.addressLine1,
        addressLine2: addressDoc.addressLine2,
        locality: addressDoc.locality,
        city: addressDoc.city,
        state: addressDoc.state,
        postalCode: addressDoc.postalCode,
        country: addressDoc.country,
        location: addressDoc.location,
        deliveryInstructions: addressDoc.deliveryInstructions,
      };
    }

    // Inline address provided
    return {
      recipientName: addressInput.recipientName,
      recipientPhone: addressInput.recipientPhone,
      addressLine1: addressInput.addressLine1,
      addressLine2: addressInput.addressLine2,
      locality: addressInput.locality,
      city: addressInput.city,
      state: addressInput.state,
      postalCode: addressInput.postalCode,
      country: addressInput.country || 'India',
      location: {
        type: 'Point',
        coordinates: addressInput.coordinates,
      },
      deliveryInstructions: addressInput.deliveryInstructions,
    };
  }
}

module.exports = new OrderService();
