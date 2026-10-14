const merchantService = require('./merchant.service');
const catalogService = require('../catalog/catalog.service');
const { sendSuccess } = require('../../common/utils/response');

class MerchantController {
  async register(req, res, next) {
    try {
      const merchant = await merchantService.registerMerchant(req.user, req.body);
      return sendSuccess(res, 201, 'Merchant registered successfully. Awaiting approval.', {
        merchant,
      });
    } catch (error) {
      return next(error);
    }
  }

  async getMe(req, res, next) {
    try {
      const merchant = await merchantService.getMyProfile(req.user._id);
      return sendSuccess(res, 200, 'Merchant profile retrieved successfully', { merchant });
    } catch (error) {
      return next(error);
    }
  }

  async updateMe(req, res, next) {
    try {
      const merchant = await merchantService.updateMyProfile(req.user._id, req.body);
      return sendSuccess(res, 200, 'Merchant profile updated successfully', { merchant });
    } catch (error) {
      return next(error);
    }
  }

  async getOrders(req, res, next) {
    try {
      const orders = await merchantService.getMerchantOrders(req.user._id, req.query);
      return sendSuccess(res, 200, 'Merchant orders retrieved', { orders });
    } catch (error) {
      return next(error);
    }
  }

  async acceptOrder(req, res, next) {
    try {
      const order = await merchantService.acceptOrder(req.user._id, req.params.id);
      return sendSuccess(res, 200, 'Order accepted by merchant', { order });
    } catch (error) {
      return next(error);
    }
  }

  async rejectOrder(req, res, next) {
    try {
      const order = await merchantService.rejectOrder(
        req.user._id,
        req.params.id,
        req.body?.reason
      );
      return sendSuccess(res, 200, 'Order rejected by merchant', { order });
    } catch (error) {
      return next(error);
    }
  }

  // Catalog methods
  async createProduct(req, res, next) {
    try {
      const product = await catalogService.createProduct(req.user._id, req.body);
      return sendSuccess(res, 201, 'Product created successfully', { product });
    } catch (error) {
      return next(error);
    }
  }

  async getProducts(req, res, next) {
    try {
      const products = await catalogService.getMerchantProducts(req.user._id);
      return sendSuccess(res, 200, 'Merchant products retrieved', { products });
    } catch (error) {
      return next(error);
    }
  }

  async getProductById(req, res, next) {
    try {
      const product = await catalogService.getProductById(req.params.id);
      return sendSuccess(res, 200, 'Product retrieved', { product });
    } catch (error) {
      return next(error);
    }
  }

  async updateProduct(req, res, next) {
    try {
      const product = await catalogService.updateProduct(req.user._id, req.params.id, req.body);
      return sendSuccess(res, 200, 'Product updated successfully', { product });
    } catch (error) {
      return next(error);
    }
  }

  async deleteProduct(req, res, next) {
    try {
      await catalogService.deleteProduct(req.user._id, req.params.id);
      return sendSuccess(res, 200, 'Product deleted successfully');
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = new MerchantController();
