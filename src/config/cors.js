const cors = require('cors');
const env = require('./env');

const corsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser clients or same-origin requests (e.g. curl, postman, mobile apps)
    if (!origin) return callback(null, true);

    if (env.CORS_ORIGINS.includes('*') || env.CORS_ORIGINS.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error(`Origin ${origin} is not allowed by CORS`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID', 'Idempotency-Key'],
  exposedHeaders: ['X-Request-ID'],
};

module.exports = cors(corsOptions);
