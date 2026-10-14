const notificationService = require('./notification.service');
const { sendSuccess } = require('../../common/utils/response');

class NotificationController {
  async getAll(req, res, next) {
    try {
      const result = await notificationService.getUserNotifications(req.user._id, req.query);
      return sendSuccess(
        res,
        200,
        'Notifications retrieved successfully',
        { notifications: result.notifications },
        result.pagination
      );
    } catch (error) {
      return next(error);
    }
  }

  async getUnreadCount(req, res, next) {
    try {
      const result = await notificationService.getUnreadCount(req.user._id);
      return sendSuccess(res, 200, 'Unread notification count retrieved', result);
    } catch (error) {
      return next(error);
    }
  }

  async markAsRead(req, res, next) {
    try {
      const notification = await notificationService.markAsRead(req.user._id, req.params.id);
      return sendSuccess(res, 200, 'Notification marked as read', { notification });
    } catch (error) {
      return next(error);
    }
  }

  async markAllAsRead(req, res, next) {
    try {
      const result = await notificationService.markAllAsRead(req.user._id);
      return sendSuccess(res, 200, 'All notifications marked as read', result);
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = new NotificationController();
