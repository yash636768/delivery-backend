const mongoose = require('mongoose');
const env = require('./env');
const logger = require('./logger');

const connectDB = async (uri = env.MONGODB_URI) => {
  try {
    mongoose.connection.on('connected', () => {
      logger.info({ uri: uri.replace(/\/\/.*@/, '//***@') }, 'MongoDB connected successfully');
    });

    mongoose.connection.on('error', (err) => {
      logger.error({ err }, 'MongoDB connection error');
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected');
    });

    await mongoose.connect(uri, {
      autoIndex: true,
      serverSelectionTimeoutMS: 5000,
    });

    return mongoose.connection;
  } catch (error) {
    logger.error({ error }, 'Failed to connect to MongoDB');
    throw error;
  }
};

const disconnectDB = async () => {
  try {
    await mongoose.connection.close();
    logger.info('MongoDB connection closed gracefully');
  } catch (error) {
    logger.error({ error }, 'Error while disconnecting from MongoDB');
    throw error;
  }
};

const checkDatabaseHealth = () => {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const stateCode = mongoose.connection.readyState;
  const isHealthy = stateCode === 1;

  return {
    status: isHealthy ? 'up' : 'down',
    state: states[stateCode] || 'unknown',
    readyState: stateCode,
  };
};

module.exports = {
  connectDB,
  disconnectDB,
  checkDatabaseHealth,
};
