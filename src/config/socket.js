const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const env = require('./env');
const logger = require('./logger');

let io = null;

const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || env.CORS_ORIGINS.includes('*') || env.CORS_ORIGINS.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by Socket.IO CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST'],
    },
    pingTimeout: 30000,
    pingInterval: 25000,
  });

  // Authentication middleware for Socket.IO
  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '');

      if (!token) {
        return next(new Error('Authentication required for socket connection'));
      }

      const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
      socket.user = decoded; // { id, role, email }
      return next();
    } catch (err) {
      logger.warn({ err: err.message }, 'Socket.IO authentication rejected');
      return next(new Error('Invalid or expired socket authentication token'));
    }
  });

  io.on('connection', (socket) => {
    logger.info(
      { socketId: socket.id, userId: socket.user?.id, role: socket.user?.role },
      'Socket client connected'
    );

    // Automatically join personal user room for targeted notifications
    if (socket.user?.id) {
      socket.join(`user:${socket.user.id}`);
    }

    // Role-specific rooms (e.g. for admins or active riders)
    if (socket.user?.role) {
      socket.join(`role:${socket.user.role}`);
    }

    socket.on('disconnect', (reason) => {
      logger.info(
        { socketId: socket.id, userId: socket.user?.id, reason },
        'Socket client disconnected'
      );
    });
  });

  const { registerTrackingSocketHandlers } = require('../modules/tracking/tracking.socket');
  registerTrackingSocketHandlers(io);

  logger.info('Socket.IO initialized');
  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error('Socket.IO has not been initialized yet');
  }
  return io;
};

const closeSocket = async () => {
  if (io) {
    await new Promise((resolve) => io.close(resolve));
    logger.info('Socket.IO closed');
    io = null;
  }
};

module.exports = {
  initSocket,
  getIO,
  closeSocket,
};
