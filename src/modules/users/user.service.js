const User = require('./user.model');
const { NotFoundError, ConflictError } = require('../../common/errors/AppError');

class UserService {
  async getProfile(userId) {
    const user = await User.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }
    return user.toJSON();
  }

  async updateProfile(userId, { name, phone }) {
    const user = await User.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    if (phone && phone !== user.phone) {
      const existing = await User.findOne({ phone, _id: { $ne: userId } });
      if (existing) {
        throw new ConflictError('Phone number is already in use by another account');
      }
      user.phone = phone;
    }

    if (name) {
      user.name = name;
    }

    await user.save();
    return user.toJSON();
  }

  async findById(userId) {
    return User.findById(userId);
  }
}

module.exports = new UserService();
