const crypto = require('crypto');
const IdempotencyRecord = require('../modules/idempotency/idempotency.model');
const { ConflictError } = require('../common/errors/AppError');

const hashPayload = (payload) => {
  const normalized = JSON.stringify(payload || {});
  return crypto.createHash('sha256').update(normalized).digest('hex');
};

const requireIdempotency = (operation) => {
  return async (req, res, next) => {
    const key = req.headers['idempotency-key'] || req.body?.idempotencyKey;
    if (!key) {
      // Idempotency key not provided, proceed normally
      return next();
    }

    const actorId = req.user?._id;
    if (!actorId) {
      return next();
    }

    const requestHash = hashPayload(req.body);

    try {
      const existingRecord = await IdempotencyRecord.findOne({
        actorId,
        operation,
        key,
      });

      if (existingRecord) {
        if (existingRecord.requestHash !== requestHash) {
          throw new ConflictError('Idempotency key reused with different request payload');
        }
        // Replay cached response
        return res.status(existingRecord.responseStatus).json(existingRecord.responseBody);
      }

      // Capture original json method
      const originalJson = res.json.bind(res);

      res.json = function (body) {
        // Only cache successful idempotent operations
        if (res.statusCode >= 200 && res.statusCode < 300) {
          const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours TTL
          IdempotencyRecord.create({
            key,
            actorId,
            operation,
            requestHash,
            responseStatus: res.statusCode,
            responseBody: body,
            expiresAt,
          }).catch((err) => {
            // Duplicate key race condition
            if (err.code !== 11000) {
              // Log but don't fail client request
            }
          });
        }
        return originalJson(body);
      };

      return next();
    } catch (error) {
      return next(error);
    }
  };
};

module.exports = requireIdempotency;
