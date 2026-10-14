class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_SERVER_ERROR', details = []) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = Array.isArray(details) ? details : [details];
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

class BadRequestError extends AppError {
  constructor(message = 'Bad request', details = [], code = 'BAD_REQUEST') {
    super(message, 400, code, details);
  }
}

class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required', details = [], code = 'UNAUTHORIZED') {
    super(message, 401, code, details);
  }
}

class ForbiddenError extends AppError {
  constructor(message = 'Access forbidden', details = [], code = 'FORBIDDEN') {
    super(message, 403, code, details);
  }
}

class NotFoundError extends AppError {
  constructor(message = 'Resource not found', details = [], code = 'NOT_FOUND') {
    super(message, 404, code, details);
  }
}

class ConflictError extends AppError {
  constructor(message = 'Resource state conflict', details = [], code = 'CONFLICT') {
    super(message, 409, code, details);
  }
}

class UnprocessableEntityError extends AppError {
  constructor(message = 'Validation failed', details = [], code = 'VALIDATION_ERROR') {
    super(message, 422, code, details);
  }
}

class TooManyRequestsError extends AppError {
  constructor(
    message = 'Too many requests, please try again later',
    details = [],
    code = 'TOO_MANY_REQUESTS'
  ) {
    super(message, 429, code, details);
  }
}

class ServiceUnavailableError extends AppError {
  constructor(
    message = 'Service temporarily unavailable',
    details = [],
    code = 'SERVICE_UNAVAILABLE'
  ) {
    super(message, 503, code, details);
  }
}

module.exports = {
  AppError,
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  UnprocessableEntityError,
  TooManyRequestsError,
  ServiceUnavailableError,
};
