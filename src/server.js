const http = require('http');
const app = require('./app');
const env = require('./config/env');
const logger = require('./config/logger');
const { connectDB, disconnectDB } = require('./config/database');
const { initSocket, closeSocket } = require('./config/socket');

let server;

const startServer = async () => {
  try {
    logger.info('Starting Universal Delivery Management System backend...');

    // 1. Connect to MongoDB
    await connectDB();

    // 2. Create HTTP Server
    server = http.createServer(app);

    // 3. Initialize Socket.IO
    initSocket(server);

    // 4. Start HTTP Server
    server.listen(env.PORT, () => {
      logger.info(
        { port: env.PORT, env: env.NODE_ENV },
        `Server is running at http://localhost:${env.PORT}`
      );
      logger.info(`Health check: http://localhost:${env.PORT}/api/v1/health`);
      logger.info(`Readiness check: http://localhost:${env.PORT}/api/v1/ready`);
      logger.info(`Swagger docs: http://localhost:${env.PORT}/api-docs`);
    });

    // 5. Start background recovery jobs
    const { startScheduledJobs } = require('./jobs');
    startScheduledJobs();
  } catch (error) {
    logger.fatal({ error }, 'Failed to start application server');
    process.exit(1);
  }
};

const gracefulShutdown = async (signal) => {
  logger.info({ signal }, 'Graceful shutdown initiated');

  if (server) {
    const { stopScheduledJobs } = require('./jobs');
    stopScheduledJobs();

    server.close(async () => {
      logger.info('HTTP server closed');
      await closeSocket();
      await disconnectDB();
      logger.info('Graceful shutdown completed successfully');
      process.exit(0);
    });

    // Force shutdown after timeout
    setTimeout(() => {
      logger.error('Could not close connections in time, forcefully shutting down');
      process.exit(1);
    }, 10000).unref();
  } else {
    process.exit(0);
  }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('unhandledRejection', (reason, promise) => {
  logger.error({ reason, promise }, 'Unhandled Promise Rejection');
});

process.on('uncaughtException', (error) => {
  logger.fatal({ error }, 'Uncaught Exception thrown');
  gracefulShutdown('uncaughtException');
});

if (require.main === module) {
  startServer();
}

module.exports = { startServer, gracefulShutdown };
