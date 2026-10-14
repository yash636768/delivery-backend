const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
    },
    channel: {
      type: String,
      enum: ['IN_APP', 'SOCKET', 'EMAIL', 'SMS'],
      default: 'IN_APP',
    },
    deliveryStatus: {
      type: String,
      enum: ['QUEUED', 'DELIVERED', 'FAILED', 'READ'],
      default: 'QUEUED',
      index: true,
    },
    readAt: {
      type: Date,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    lastAttemptAt: {
      type: Date,
    },
    errorDetails: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({ userId: 1, deliveryStatus: 1, createdAt: -1 });

const Notification = mongoose.model('Notification', notificationSchema);

module.exports = Notification;
