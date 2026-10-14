const mongoose = require('mongoose');
const { ORDER_STATUS, PAYMENT_STATUS, PAYMENT_METHOD } = require('../../common/constants');

const addressSnapshotSchema = new mongoose.Schema(
  {
    recipientName: { type: String, required: true },
    recipientPhone: { type: String, required: true },
    addressLine1: { type: String, required: true },
    addressLine2: { type: String },
    locality: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, default: 'India' },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [lng, lat]
        required: true,
      },
    },
    deliveryInstructions: { type: String },
  },
  { _id: false }
);

const packageDetailsSchema = new mongoose.Schema(
  {
    weightGrams: { type: Number, required: true, min: 1 },
    packageType: { type: String, default: 'PARCEL' },
    dimensions: {
      lengthCm: { type: Number, min: 0 },
      widthCm: { type: Number, min: 0 },
      heightCm: { type: Number, min: 0 },
    },
    isFragile: { type: Boolean, default: false },
    specialInstructions: { type: String },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    merchantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Merchant',
      index: true,
    },
    orderType: {
      type: String,
      enum: ['PARCEL', 'FOOD', 'GROCERY', 'DOCUMENT', 'ECOMMERCE'],
      default: 'PARCEL',
    },
    pickupAddressSnapshot: {
      type: addressSnapshotSchema,
      required: true,
    },
    dropAddressSnapshot: {
      type: addressSnapshotSchema,
      required: true,
    },
    items: [
      {
        name: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        priceMinorUnits: { type: Number, min: 0 },
        weightGrams: { type: Number, min: 0 },
      },
    ],
    packageDetails: {
      type: packageDetailsSchema,
      required: true,
    },
    pricingQuoteId: {
      type: String,
    },
    pricingBreakdown: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    deliveryFee: {
      type: Number,
      required: true,
      min: 0,
    },
    discount: {
      type: Number,
      default: 0,
      min: 0,
    },
    tax: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentMethod: {
      type: String,
      enum: Object.values(PAYMENT_METHOD),
      default: PAYMENT_METHOD.COD,
    },
    paymentStatus: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PENDING,
      index: true,
    },
    orderStatus: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      default: ORDER_STATUS.DRAFT,
      index: true,
    },
    scheduledAt: {
      type: Date,
      index: true,
    },
    confirmedAt: {
      type: Date,
    },
    cancelledAt: {
      type: Date,
    },
    cancellationReason: {
      type: String,
    },
    idempotencyKey: {
      type: String,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for order querying and history
orderSchema.index({ customerId: 1, orderStatus: 1, createdAt: -1 });
orderSchema.index({ merchantId: 1, orderStatus: 1 });

const Order = mongoose.model('Order', orderSchema);

module.exports = Order;
