const userService = require('./user.service');
const { sendSuccess } = require('../../common/utils/response');

class UserController {
  async updateMe(req, res, next) {
    try {
      const updatedUser = await userService.updateProfile(req.user._id, req.body);
      return sendSuccess(res, 200, 'Profile updated successfully', { user: updatedUser });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = new UserController();
