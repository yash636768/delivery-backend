const notificationService = require('../modules/notifications/notification.service');
const logger = require('../config/logger');

const runNotificationRetryJob = async () => {
  try {
    const result = await notificationService.retryFailedNotifications(3);
    return result;
  } catch (err) {
    logger.error({ err }, 'Error running notificationRetryJob');
    return { error: err.message };
  }
};

module.exports = { runNotificationRetryJob };
