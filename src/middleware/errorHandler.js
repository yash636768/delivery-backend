const logger = require('../config/logger');
const { AppError } = require('../common/errors/AppError');

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const reqId = req.id || 'unknown';

  // 1. Handled AppError instances
  if (err instanceof AppError) {
    logger.warn(
      {
        reqId,
        statusCode: err.statusCode,
        code: err.code,
        message: err.message,
        details: err.details,
      },
      'Handled application error'
    );
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code,
      details: err.details,
    });
  }

  // 2. SyntaxError (e.g. malformed JSON in request body)
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON payload provided',
      code: 'MALFORMED_JSON',
      details: [err.message],
    });
  }

  // 3. Mongoose Validation Error
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e) => ({
      path: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details,
    });
  }

  // 4. Mongoose CastError (e.g. invalid ObjectId)
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid format for field '${err.path}'`,
      code: 'INVALID_FIELD_FORMAT',
      details: [`Value '${err.value}' is not a valid ${err.kind}`],
    });
  }

  // 5. MongoDB Duplicate Key Error (E11000)
  if (err.code === 11000) {
    const fields = Object.keys(err.keyValue || {});
    return res.status(409).json({
      success: false,
      message: `Duplicate entry for field(s): ${fields.join(', ')}`,
      code: 'DUPLICATE_KEY',
      details: fields.map((f) => `A record with ${f} '${err.keyValue[f]}' already exists`),
    });
  }

  // 6. JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      message: 'Invalid authorization token',
      code: 'INVALID_TOKEN',
      details: [],
    });
  }
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: 'Authorization token has expired',
      code: 'TOKEN_EXPIRED',
      details: [],
    });
  }

  // 7. Uncaught / Unexpected 500 error
  logger.error(
    {
      reqId,
      err: {
        message: err.message,
        stack: err.stack,
        name: err.name,
      },
    },
    'Unhandled server error'
  );

  return res.status(500).json({
    success: false,
    message: 'An unexpected internal server error occurred',
    code: 'INTERNAL_SERVER_ERROR',
    details: [],
  });
};

module.exports = errorHandler;
