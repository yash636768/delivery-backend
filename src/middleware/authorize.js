const { ForbiddenError, UnauthorizedError } = require('../common/errors/AppError');

const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ForbiddenError(`Access forbidden: requires role [${allowedRoles.join(', ')}]`)
      );
    }

    return next();
  };
};

module.exports = authorize;
