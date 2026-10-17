const Product = require('./product.model');
const Merchant = require('../merchants/merchant.model');
const { NotFoundError, ConflictError, ForbiddenError } = require('../../common/errors/AppError');

class CatalogService {
  async createProduct(userId, data) {
    const merchant = await Merchant.findOne({ ownerId: userId });
    if (!merchant) {
      throw new ForbiddenError('Only registered merchants can create catalog products');
    }

    const existingSku = await Product.findOne({
      merchantId: merchant._id,
      sku: data.sku.toUpperCase(),
    });
    if (existingSku) {
      throw new ConflictError(`Product with SKU '${data.sku}' already exists in your catalog`);
    }

    const product = await Product.create({
      ...data,
      sku: data.sku.toUpperCase(),
      merchantId: merchant._id,
    });

    return product;
  }

  async getMerchantProducts(userId) {
    const merchant = await Merchant.findOne({ ownerId: userId });
    if (!merchant) {
      throw new NotFoundError('Merchant not found');
    }
    return Product.find({ merchantId: merchant._id, active: true }).sort({ createdAt: -1 });
  }

  async getProductById(productId) {
    const product = await Product.findById(productId);
    if (!product || !product.active) {
      throw new NotFoundError('Product not found');
    }
    return product;
  }

  async updateProduct(userId, productId, updates) {
    const merchant = await Merchant.findOne({ ownerId: userId });
    if (!merchant) {
      throw new ForbiddenError('Merchant account required');
    }

    const product = await Product.findOne({ _id: productId, merchantId: merchant._id });
    if (!product) {
      throw new NotFoundError('Product not found in your catalog');
    }

    Object.assign(product, updates);
    await product.save();
    return product;
  }

  async deleteProduct(userId, productId) {
    const merchant = await Merchant.findOne({ ownerId: userId });
    if (!merchant) {
      throw new ForbiddenError('Merchant account required');
    }

    const product = await Product.findOne({ _id: productId, merchantId: merchant._id });
    if (!product) {
      throw new NotFoundError('Product not found in your catalog');
    }

    product.active = false;
    await product.save();
    return { success: true };
  }
}

module.exports = new CatalogService();
