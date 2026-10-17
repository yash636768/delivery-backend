const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../../config/env');

const generateAccessToken = (user) => {
  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
      email: user.email,
    },
    env.JWT_ACCESS_SECRET,
    {
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    }
  );
};

const generateRefreshTokenString = () => {
  return crypto.randomBytes(40).toString('hex');
};

const hashToken = (token) => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

const verifyAccessToken = (token) => {
  return jwt.verify(token, env.JWT_ACCESS_SECRET);
};

module.exports = {
  generateAccessToken,
  generateRefreshTokenString,
  hashToken,
  verifyAccessToken,
};
