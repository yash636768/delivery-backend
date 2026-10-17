const rateLimit = require('express-rate-limit');
const { TooManyRequestsError } = require('../common/errors/AppError');

const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 100,
  message = 'Too many requests',
}) => {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res, next) => {
      next(new TooManyRequestsError(message));
    },
    skip: (req) => {
      // Allow bypassing in automated testing
      return process.env.NODE_ENV === 'test' && !req.headers['x-test-rate-limit'];
    },
  });
};

const apiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: 'API rate limit exceeded, please slow down',
});

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many authentication attempts from this IP, please try again in 15 minutes',
});

const locationLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: 'Rider location update rate limit exceeded',
});

module.exports = {
  createRateLimiter,
  apiLimiter,
  authLimiter,
  locationLimiter,
};
