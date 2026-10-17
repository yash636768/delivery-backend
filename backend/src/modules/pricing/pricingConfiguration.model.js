const mongoose = require('mongoose');

const pricingConfigurationSchema = new mongoose.Schema(
  {
    currency: {
      type: String,
      default: 'INR',
    },
    baseFareMinorUnits: {
      type: Number,
      required: true,
      default: 4000, // 40.00 INR
      min: [0, 'Base fare cannot be negative'],
    },
    perKmRateMinorUnits: {
      type: Number,
      required: true,
      default: 1200, // 12.00 INR per km
      min: [0, 'Per km rate cannot be negative'],
    },
    perKgRateMinorUnits: {
      type: Number,
      required: true,
      default: 500, // 5.00 INR per kg above 1kg
      min: [0, 'Per kg rate cannot be negative'],
    },
    minimumFeeMinorUnits: {
      type: Number,
      required: true,
      default: 5000, // 50.00 INR
      min: [0, 'Minimum fee cannot be negative'],
    },
    maximumFeeMinorUnits: {
      type: Number,
      required: true,
      default: 100000, // 1000.00 INR
      min: [0, 'Maximum fee cannot be negative'],
    },
    handlingFeeMinorUnits: {
      type: Number,
      required: true,
      default: 1000, // 10.00 INR
      min: [0, 'Handling fee cannot be negative'],
    },
    surgeMultiplier: {
      type: Number,
      required: true,
      default: 1.0,
      min: [1.0, 'Surge multiplier must be at least 1.0'],
      max: [5.0, 'Surge multiplier cannot exceed 5.0'],
    },
    taxRatePercentage: {
      type: Number,
      required: true,
      default: 18, // 18% GST
      min: [0, 'Tax rate cannot be negative'],
      max: [100, 'Tax rate cannot exceed 100%'],
    },
    maxServiceDistanceKm: {
      type: Number,
      required: true,
      default: 50,
      min: [1, 'Max service distance must be at least 1 km'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const PricingConfiguration = mongoose.model('PricingConfiguration', pricingConfigurationSchema);

module.exports = PricingConfiguration;
