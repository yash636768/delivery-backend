const mongoose = require('mongoose');
const {
  RIDER_VERIFICATION_STATUS,
  RIDER_AVAILABILITY_STATUS,
  VEHICLE_TYPE,
} = require('../../common/constants');
const env = require('../../config/env');

const riderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    vehicleType: {
      type: String,
      enum: Object.values(VEHICLE_TYPE),
      default: VEHICLE_TYPE.MOTORCYCLE,
    },
    vehicleRegistration: {
      type: String,
      required: [true, 'Vehicle registration number is required'],
      trim: true,
    },
    licenseNumber: {
      type: String,
      trim: true,
    },
    verificationStatus: {
      type: String,
      enum: Object.values(RIDER_VERIFICATION_STATUS),
      default: RIDER_VERIFICATION_STATUS.PENDING,
      index: true,
    },
    availabilityStatus: {
      type: String,
      enum: Object.values(RIDER_AVAILABILITY_STATUS),
      default: RIDER_AVAILABILITY_STATUS.OFFLINE,
      index: true,
    },
    currentLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [lng, lat]
        default: [0, 0],
      },
    },
    lastLocationAt: {
      type: Date,
      index: true,
    },
    maximumConcurrentDeliveries: {
      type: Number,
      default: env.MAX_ACTIVE_DELIVERIES_PER_RIDER || 2,
      min: 1,
      max: 5,
    },
    activeDeliveryCount: {
      type: Number,
      default: 0,
      min: 0,
      index: true,
    },
    rating: {
      type: Number,
      default: 5.0,
      min: 1.0,
      max: 5.0,
    },
    totalRatingsCount: {
      type: Number,
      default: 0,
    },
    totalCompletedDeliveries: {
      type: Number,
      default: 0,
    },
    totalCancelledDeliveries: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Geospatial and compound indexes for candidate selection and query performance
riderSchema.index({ currentLocation: '2dsphere' });
riderSchema.index({
  verificationStatus: 1,
  availabilityStatus: 1,
  currentLocation: '2dsphere',
  lastLocationAt: -1,
});
riderSchema.index({ verificationStatus: 1, availabilityStatus: 1, activeDeliveryCount: 1 });

const Rider = mongoose.model('Rider', riderSchema);

module.exports = Rider;
