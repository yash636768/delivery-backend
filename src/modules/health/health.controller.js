const { checkDatabaseHealth } = require('../../config/database');
const { sendSuccess, sendError } = require('../../common/utils/response');

const getHealth = (req, res) => {
  return sendSuccess(res, 200, 'Service is healthy', {
    status: 'healthy',
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
};

const getReadiness = (req, res) => {
  const dbHealth = checkDatabaseHealth();
  if (dbHealth.status === 'up') {
    return sendSuccess(res, 200, 'Service is ready to accept traffic', {
      status: 'ready',
      database: dbHealth.status,
      timestamp: new Date().toISOString(),
    });
  }

  return sendError(res, 503, 'Service is not ready - database unavailable', 'SERVICE_UNAVAILABLE', [
    { component: 'database', status: dbHealth.status },
  ]);
};

module.exports = {
  getHealth,
  getReadiness,
};
