const authService = require('./auth.service');
const { sendSuccess } = require('../../common/utils/response');

class AuthController {
  async register(req, res, next) {
    try {
      const result = await authService.register(req.body);
      return sendSuccess(res, 201, 'User registered successfully', result);
    } catch (error) {
      return next(error);
    }
  }

  async login(req, res, next) {
    try {
      const result = await authService.login(req.body);
      return sendSuccess(res, 200, 'Login successful', result);
    } catch (error) {
      return next(error);
    }
  }

  async refresh(req, res, next) {
    try {
      const { refreshToken } = req.body;
      const result = await authService.refreshToken(refreshToken);
      return sendSuccess(res, 200, 'Tokens refreshed successfully', result);
    } catch (error) {
      return next(error);
    }
  }

  async logout(req, res, next) {
    try {
      const { refreshToken } = req.body;
      const userId = req.user?._id;
      await authService.logout(refreshToken, userId);
      return sendSuccess(res, 200, 'Logged out successfully');
    } catch (error) {
      return next(error);
    }
  }

  async logoutAll(req, res, next) {
    try {
      await authService.logoutAll(req.user._id);
      return sendSuccess(res, 200, 'Logged out from all sessions successfully');
    } catch (error) {
      return next(error);
    }
  }

  async getMe(req, res) {
    return sendSuccess(res, 200, 'Current profile retrieved successfully', {
      user: req.user.toJSON(),
    });
  }

  async changePassword(req, res, next) {
    try {
      const { currentPassword, newPassword } = req.body;
      await authService.changePassword(req.user._id, currentPassword, newPassword);
      return sendSuccess(res, 200, 'Password changed successfully');
    } catch (error) {
      return next(error);
    }
  }

  async forgotPassword(req, res, next) {
    try {
      const { email } = req.body;
      const result = await authService.forgotPassword(email);
      return sendSuccess(res, 200, result.message, result);
    } catch (error) {
      return next(error);
    }
  }

  async resetPassword(req, res, next) {
    try {
      const { token, newPassword } = req.body;
      await authService.resetPassword(token, newPassword);
      return sendSuccess(res, 200, 'Password has been reset successfully. Please log in.');
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = new AuthController();
