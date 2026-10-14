const Address = require('./address.model');
const { NotFoundError, ForbiddenError } = require('../../common/errors/AppError');

class AddressService {
  async createAddress(userId, data) {
    if (data.isDefault) {
      await Address.updateMany({ userId }, { isDefault: false });
    }

    const { coordinates, ...rest } = data;
    const address = await Address.create({
      ...rest,
      userId,
      location: {
        type: 'Point',
        coordinates,
      },
    });

    return address;
  }

  async getUserAddresses(userId) {
    return Address.find({ userId }).sort({ isDefault: -1, createdAt: -1 });
  }

  async getAddressById(userId, addressId) {
    const address = await Address.findById(addressId);
    if (!address) {
      throw new NotFoundError('Address not found');
    }
    if (address.userId.toString() !== userId.toString()) {
      throw new ForbiddenError('Unauthorized access to address');
    }
    return address;
  }

  async updateAddress(userId, addressId, data) {
    const address = await this.getAddressById(userId, addressId);

    if (data.isDefault) {
      await Address.updateMany({ userId, _id: { $ne: addressId } }, { isDefault: false });
    }

    if (data.coordinates) {
      address.location = {
        type: 'Point',
        coordinates: data.coordinates,
      };
      delete data.coordinates;
    }

    Object.assign(address, data);
    await address.save();
    return address;
  }

  async deleteAddress(userId, addressId) {
    await this.getAddressById(userId, addressId);
    await Address.findByIdAndDelete(addressId);
    return { success: true };
  }
}

module.exports = new AddressService();
