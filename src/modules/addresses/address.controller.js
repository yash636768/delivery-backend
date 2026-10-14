const addressService = require('./address.service');
const { sendSuccess } = require('../../common/utils/response');

class AddressController {
  async create(req, res, next) {
    try {
      const address = await addressService.createAddress(req.user._id, req.body);
      return sendSuccess(res, 201, 'Address created successfully', { address });
    } catch (error) {
      return next(error);
    }
  }

  async getAll(req, res, next) {
    try {
      const addresses = await addressService.getUserAddresses(req.user._id);
      return sendSuccess(res, 200, 'Addresses retrieved successfully', { addresses });
    } catch (error) {
      return next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const address = await addressService.getAddressById(req.user._id, req.params.id);
      return sendSuccess(res, 200, 'Address retrieved successfully', { address });
    } catch (error) {
      return next(error);
    }
  }

  async update(req, res, next) {
    try {
      const address = await addressService.updateAddress(req.user._id, req.params.id, req.body);
      return sendSuccess(res, 200, 'Address updated successfully', { address });
    } catch (error) {
      return next(error);
    }
  }

  async remove(req, res, next) {
    try {
      await addressService.deleteAddress(req.user._id, req.params.id);
      return sendSuccess(res, 200, 'Address deleted successfully');
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = new AddressController();
