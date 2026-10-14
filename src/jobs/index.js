const { runAssignmentExpiryJob } = require('./assignmentExpiry.job');
const { runScheduledOrdersJob } = require('./scheduledOrders.job');
const { runNotificationRetryJob } = require('./notificationRetry.job');
const { runStaleDeliveryMonitorJob } = require('./staleDeliveryMonitor.job');
const logger = require('../config/logger');

let timers = [];

const startScheduledJobs = () => {
  logger.info('Initializing background recovery and monitoring jobs...');

  // Offer expiry checked every 10 seconds
  const expiryTimer = setInterval(async () => {
    await runAssignmentExpiryJob();
  }, 10000);
  timers.push(expiryTimer);

  // Scheduled orders checked every 30 seconds
  const scheduledTimer = setInterval(async () => {
    await runScheduledOrdersJob();
  }, 30000);
  timers.push(scheduledTimer);

  // Notification retries checked every 30 seconds
  const notifTimer = setInterval(async () => {
    await runNotificationRetryJob();
  }, 30000);
  timers.push(notifTimer);

  // Stale deliveries checked every 5 minutes
  const staleTimer = setInterval(async () => {
    await runStaleDeliveryMonitorJob();
  }, 300000);
  timers.push(staleTimer);

  logger.info('Background jobs running');
};

const stopScheduledJobs = () => {
  timers.forEach((t) => clearInterval(t));
  timers = [];
  logger.info('Background jobs stopped');
};

module.exports = {
  startScheduledJobs,
  stopScheduledJobs,
  runAssignmentExpiryJob,
  runScheduledOrdersJob,
  runNotificationRetryJob,
  runStaleDeliveryMonitorJob,
};
