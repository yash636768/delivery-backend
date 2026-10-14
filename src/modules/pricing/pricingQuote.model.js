const mongoose = require('mongoose');

const pricingQuoteSchema = new mongoose.Schema(
  {
    quoteId: {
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
    origin: {
      type: [Number], // [lng, lat]
      required: true,
    },
    destination: {
      type: [Number], // [lng, lat]
      required: true,
    },
    distanceMeters: {
      type: Number,
      required: true,
    },
    distanceKm: {
      type: Number,
      required: true,
    },
    estimatedDurationSeconds: {
      type: Number,
      required: true,
    },
    packageWeightGrams: {
      type: Number,
      required: true,
    },
    breakdown: {
      baseFareMinorUnits: { type: Number, required: true },
      distanceChargeMinorUnits: { type: Number, required: true },
      weightChargeMinorUnits: { type: Number, required: true },
      handlingFeeMinorUnits: { type: Number, required: true },
      surgeMultiplier: { type: Number, required: true },
      subtotalMinorUnits: { type: Number, required: true },
      taxMinorUnits: { type: Number, required: true },
      discountMinorUnits: { type: Number, default: 0 },
      totalMinorUnits: { type: Number, required: true },
    },
    currency: {
      type: String,
      default: 'INR',
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
    isUsed: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const PricingQuote = mongoose.model('PricingQuote', pricingQuoteSchema);

module.exports = PricingQuote;
