const mongoose = require('mongoose');
const { DELIVERY_STATUS } = require('../../common/constants');

const deliverySchema = new mongoose.Schema(
  {
    deliveryNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      unique: true, // Prevent multiple active deliveries for the same order
      index: true,
    },
    riderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Rider',
      index: true,
    },
    pickupLocationSnapshot: {
      recipientName: { type: String, required: true },
      recipientPhone: { type: String, required: true },
      addressLine1: { type: String, required: true },
      locality: { type: String, required: true },
      city: { type: String, required: true },
      location: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], required: true },
      },
      deliveryInstructions: { type: String },
    },
    dropLocationSnapshot: {
      recipientName: { type: String, required: true },
      recipientPhone: { type: String, required: true },
      addressLine1: { type: String, required: true },
      locality: { type: String, required: true },
      city: { type: String, required: true },
      location: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], required: true },
      },
      deliveryInstructions: { type: String },
    },
    deliveryStatus: {
      type: String,
      enum: Object.values(DELIVERY_STATUS),
      default: DELIVERY_STATUS.PENDING_ASSIGNMENT,
      index: true,
    },
    assignmentAttempts: {
      type: Number,
      default: 0,
    },
    currentOfferId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryOffer',
    },
    manualAssignmentRequired: {
      type: Boolean,
      default: false,
      index: true,
    },
    assignedAt: { type: Date },
    acceptedAt: { type: Date },
    arrivedAtPickupAt: { type: Date },
    pickedUpAt: { type: Date },
    inTransitAt: { type: Date },
    arrivedAtDropoffAt: { type: Date },
    deliveredAt: { type: Date },
    estimatedArrivalAt: { type: Date },
    actualDistanceMeters: { type: Number },
    proofOfDelivery: {
      method: { type: String, enum: ['OTP', 'SIGNATURE', 'PHOTO'], default: 'OTP' },
      otpHash: { type: String, select: false },
      completedAt: { type: Date },
      recipientNotes: { type: String },
      verifiedByRiderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Rider' },
    },
    failureReason: { type: String },
  },
  {
    timestamps: true,
  }
);

deliverySchema.index({ deliveryStatus: 1, riderId: 1 });

const Delivery = mongoose.model('Delivery', deliverySchema);

module.exports = Delivery;
