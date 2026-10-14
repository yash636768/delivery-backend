const pricingService = require('./pricing.service');
const { sendSuccess } = require('../../common/utils/response');

class PricingController {
  async getQuote(req, res, next) {
    try {
      const quote = await pricingService.calculateQuote({
        customerId: req.user._id,
        ...req.body,
      });
      return sendSuccess(res, 201, 'Pricing quote generated successfully', { quote });
    } catch (error) {
      return next(error);
    }
  }

  async getConfig(req, res, next) {
    try {
      const config = await pricingService.getOrInitConfig();
      return sendSuccess(res, 200, 'Pricing configuration retrieved', { config });
    } catch (error) {
      return next(error);
    }
  }

  async updateConfig(req, res, next) {
    try {
      const config = await pricingService.updateConfig(req.body);
      return sendSuccess(res, 200, 'Pricing configuration updated successfully', { config });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = new PricingController();
