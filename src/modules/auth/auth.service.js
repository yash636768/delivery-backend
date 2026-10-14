const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const User = require('../users/user.model');
const RefreshToken = require('./refreshToken.model');
const PasswordResetToken = require('./passwordResetToken.model');
const {
  ConflictError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  BadRequestError,
} = require('../../common/errors/AppError');
const { ACCOUNT_STATUS } = require('../../common/constants');
const {
  generateAccessToken,
  generateRefreshTokenString,
  hashToken,
} = require('../../common/utils/token');

class AuthService {
  async register({ name, email, phone, password, role }) {
    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
      throw new ConflictError('Email is already registered');
    }

    const existingPhone = await User.findOne({ phone });
    if (existingPhone) {
      throw new ConflictError('Phone number is already registered');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      phone,
      passwordHash,
      role,
    });

    const tokens = await this._createTokenPair(user);

    return {
      user: user.toJSON(),
      ...tokens,
    };
  }

  async login({ email, password }) {
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw new UnauthorizedError('Invalid email or password');
    }

    if (user.accountStatus === ACCOUNT_STATUS.SUSPENDED) {
      throw new ForbiddenError('Account is suspended. Please contact support.');
    }

    if (user.accountStatus === ACCOUNT_STATUS.DEACTIVATED) {
      throw new ForbiddenError('Account has been deactivated.');
    }

    user.lastLoginAt = new Date();
    await user.save();

    const tokens = await this._createTokenPair(user);

    return {
      user: user.toJSON(),
      ...tokens,
    };
  }

  async refreshToken(rawRefreshToken) {
    const tokenHash = hashToken(rawRefreshToken);
    const tokenDoc = await RefreshToken.findOne({ tokenHash });

    if (!tokenDoc) {
      throw new UnauthorizedError('Invalid refresh token');
    }

    // Reuse detection
    if (tokenDoc.isRevoked) {
      await RefreshToken.updateMany({ family: tokenDoc.family }, { isRevoked: true });
      throw new ForbiddenError('Refresh token reuse detected. All sessions revoked for security.');
    }

    if (new Date() > tokenDoc.expiresAt) {
      tokenDoc.isRevoked = true;
      await tokenDoc.save();
      throw new UnauthorizedError('Refresh token has expired');
    }

    const user = await User.findById(tokenDoc.userId);
    if (!user) {
      throw new UnauthorizedError('User associated with token no longer exists');
    }

    if (
      user.accountStatus === ACCOUNT_STATUS.SUSPENDED ||
      user.accountStatus === ACCOUNT_STATUS.DEACTIVATED
    ) {
      throw new ForbiddenError('Account is not active');
    }

    // Mark old token as revoked (rotation)
    tokenDoc.isRevoked = true;
    await tokenDoc.save();

    // Issue new pair with same family
    const newAccessToken = generateAccessToken(user);
    const newRawRefreshToken = generateRefreshTokenString();
    const newHash = hashToken(newRawRefreshToken);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await RefreshToken.create({
      userId: user._id,
      tokenHash: newHash,
      family: tokenDoc.family,
      expiresAt,
    });

    return {
      accessToken: newAccessToken,
      refreshToken: newRawRefreshToken,
    };
  }

  async logout(rawRefreshToken, userId) {
    if (rawRefreshToken) {
      const tokenHash = hashToken(rawRefreshToken);
      await RefreshToken.findOneAndUpdate({ tokenHash }, { isRevoked: true });
    } else if (userId) {
      await RefreshToken.updateMany({ userId, isRevoked: false }, { isRevoked: true });
    }
    return { success: true };
  }

  async logoutAll(userId) {
    await RefreshToken.updateMany({ userId }, { isRevoked: true });
    return { success: true };
  }

  async changePassword(userId, currentPassword, newPassword) {
    const user = await User.findById(userId).select('+passwordHash');
    if (!user) {
      throw new NotFoundError('User not found');
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      throw new BadRequestError('Current password is incorrect');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    // Revoke all refresh tokens to force re-login on all devices
    await RefreshToken.updateMany({ userId }, { isRevoked: true });

    return { success: true };
  }

  async forgotPassword(email) {
    const user = await User.findOne({ email });
    if (!user) {
      // Avoid user enumeration
      return {
        message:
          'If an account exists with this email, password reset instructions have been provided.',
      };
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);

    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await PasswordResetToken.create({
      userId: user._id,
      tokenHash,
      expiresAt,
    });

    return {
      message:
        'Password reset token generated. In development mode without an email provider, use this reset token.',
      resetToken: rawToken,
      expiresIn: '1 hour',
    };
  }

  async resetPassword(token, newPassword) {
    const tokenHash = hashToken(token);
    const resetDoc = await PasswordResetToken.findOne({
      tokenHash,
      usedAt: { $exists: false },
      expiresAt: { $gt: new Date() },
    });

    if (!resetDoc) {
      throw new BadRequestError('Invalid or expired password reset token');
    }

    const user = await User.findById(resetDoc.userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    resetDoc.usedAt = new Date();
    await resetDoc.save();

    await RefreshToken.updateMany({ userId: user._id }, { isRevoked: true });

    return { success: true };
  }

  async _createTokenPair(user) {
    const accessToken = generateAccessToken(user);
    const rawRefreshToken = generateRefreshTokenString();
    const tokenHash = hashToken(rawRefreshToken);
    const family = crypto.randomUUID();

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    await RefreshToken.create({
      userId: user._id,
      tokenHash,
      family,
      expiresAt,
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
    };
  }
}

module.exports = new AuthService();
