const { UnauthorizedError, ForbiddenError } = require('../common/errors/AppError');
const { verifyAccessToken } = require('../common/utils/token');
const User = require('../modules/users/user.model');
const { ACCOUNT_STATUS } = require('../common/constants');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Authentication token missing or invalid');
    }

    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        throw new UnauthorizedError('Access token expired', [], 'TOKEN_EXPIRED');
      }
      throw new UnauthorizedError('Invalid access token', [], 'INVALID_TOKEN');
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      throw new UnauthorizedError('User account not found');
    }

    if (user.accountStatus === ACCOUNT_STATUS.SUSPENDED) {
      throw new ForbiddenError('Account is suspended');
    }

    if (user.accountStatus === ACCOUNT_STATUS.DEACTIVATED) {
      throw new ForbiddenError('Account is deactivated');
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = authenticate;
