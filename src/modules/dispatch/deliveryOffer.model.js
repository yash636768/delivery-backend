const mongoose = require('mongoose');
const { OFFER_STATUS } = require('../../common/constants');

const deliveryOfferSchema = new mongoose.Schema(
  {
    deliveryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Delivery',
      required: true,
      index: true,
    },
    riderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Rider',
      required: true,
      index: true,
    },
    offerStatus: {
      type: String,
      enum: Object.values(OFFER_STATUS),
      default: OFFER_STATUS.PENDING,
      index: true,
    },
    offeredAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    respondedAt: {
      type: Date,
    },
    rejectionReason: {
      type: String,
    },
    attemptNumber: {
      type: Number,
      default: 1,
    },
    distanceToPickupMeters: {
      type: Number,
    },
    estimatedPickupEtaSeconds: {
      type: Number,
    },
    score: {
      type: Number,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index to quickly find active offers for a rider or delivery
deliveryOfferSchema.index({ deliveryId: 1, riderId: 1, offerStatus: 1 });
deliveryOfferSchema.index({ riderId: 1, offerStatus: 1 });

const DeliveryOffer = mongoose.model('DeliveryOffer', deliveryOfferSchema);

module.exports = DeliveryOffer;
