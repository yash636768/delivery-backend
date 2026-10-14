const mongoose = require('mongoose');

const riderLocationHistorySchema = new mongoose.Schema(
  {
    riderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Rider',
      required: true,
      index: true,
    },
    deliveryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Delivery',
      index: true,
    },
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
    accuracyMeters: {
      type: Number,
    },
    speedKmh: {
      type: Number,
    },
    bearingDegrees: {
      type: Number,
    },
    recordedAt: {
      type: Date,
      default: Date.now,
      index: { expires: 604800 }, // 7 days retention policy
    },
  },
  {
    timestamps: false,
  }
);

riderLocationHistorySchema.index({ riderId: 1, recordedAt: -1 });

const RiderLocationHistory = mongoose.model('RiderLocationHistory', riderLocationHistorySchema);

module.exports = RiderLocationHistory;
