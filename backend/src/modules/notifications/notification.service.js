const Notification = require('./notification.model');
const { getIO } = require('../../config/socket');
const { NotFoundError, ForbiddenError } = require('../../common/errors/AppError');
const logger = require('../../config/logger');

class NotificationService {
  /**
   * Persists a notification to the database outbox and attempts real-time delivery
   */
  async createNotification({ userId, type, title, message, payload = {}, channel = 'IN_APP' }) {
    const notification = await Notification.create({
      userId,
      type,
      title,
      message,
      payload,
      channel,
      deliveryStatus: 'QUEUED',
      attempts: 1,
      lastAttemptAt: new Date(),
    });

    // Attempt instant dispatch via Socket.IO to user room
    try {
      const io = getIO();
      const userRoom = `user:${userId.toString()}`;
      io.to(userRoom).emit('notification', {
        id: notification._id,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        payload: notification.payload,
        createdAt: notification.createdAt,
      });

      notification.deliveryStatus = 'DELIVERED';
      await notification.save();
    } catch (err) {
      // Socket delivery could not complete synchronously; left as QUEUED for outbox retry job
      logger.debug(
        { err: err.message, notificationId: notification._id },
        'Socket delivery deferred to outbox'
      );
    }

    return notification;
  }

  async getUserNotifications(userId, query = {}) {
    const filter = { userId };
    if (query.unreadOnly === true || query.unreadOnly === 'true') {
      filter.deliveryStatus = { $ne: 'READ' };
    }

    const page = Math.max(1, parseInt(query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 20));
    const skip = (page - 1) * limit;

    const [notifications, total] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Notification.countDocuments(filter),
    ]);

    return {
      notifications,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getUnreadCount(userId) {
    const count = await Notification.countDocuments({
      userId,
      deliveryStatus: { $ne: 'READ' },
    });
    return { unreadCount: count };
  }

  async markAsRead(userId, notificationId) {
    const notification = await Notification.findById(notificationId);
    if (!notification) {
      throw new NotFoundError('Notification not found');
    }

    if (notification.userId.toString() !== userId.toString()) {
      throw new ForbiddenError('Unauthorized access to notification');
    }

    notification.deliveryStatus = 'READ';
    notification.readAt = new Date();
    await notification.save();

    return notification;
  }

  async markAllAsRead(userId) {
    const result = await Notification.updateMany(
      { userId, deliveryStatus: { $ne: 'READ' } },
      { $set: { deliveryStatus: 'READ', readAt: new Date() } }
    );
    return { updatedCount: result.modifiedCount };
  }

  /**
   * Background outbox retry job processor for failed or pending notifications
   */
  async retryFailedNotifications(maxAttempts = 3) {
    const pending = await Notification.find({
      deliveryStatus: { $in: ['QUEUED', 'FAILED'] },
      attempts: { $lt: maxAttempts },
    }).limit(50);

    let dispatchedCount = 0;

    for (const item of pending) {
      item.attempts += 1;
      item.lastAttemptAt = new Date();

      try {
        const io = getIO();
        io.to(`user:${item.userId.toString()}`).emit('notification', {
          id: item._id,
          type: item.type,
          title: item.title,
          message: item.message,
          payload: item.payload,
          createdAt: item.createdAt,
        });

        item.deliveryStatus = 'DELIVERED';
        dispatchedCount++;
      } catch (err) {
        if (item.attempts >= maxAttempts) {
          item.deliveryStatus = 'FAILED';
          item.errorDetails = err.message;
        }
      }

      await item.save();
    }

    return { processedCount: pending.length, dispatchedCount };
  }
}

module.exports = new NotificationService();
