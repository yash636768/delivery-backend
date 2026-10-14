const { Router } = require('express');
const pricingController = require('./pricing.controller');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const validate = require('../../middleware/validate');
const { quoteRequestSchema, updatePricingConfigSchema } = require('./pricing.validation');
const { ROLES } = require('../../common/constants');

const router = Router();

// Customer pricing quote generation
router.post(
  '/quote',
  authenticate,
  validate({ body: quoteRequestSchema }),
  pricingController.getQuote
);

// Admin pricing configuration routes
router.get('/config', authenticate, authorize(ROLES.ADMIN), pricingController.getConfig);

router.patch(
  '/config',
  authenticate,
  authorize(ROLES.ADMIN),
  validate({ body: updatePricingConfigSchema }),
  pricingController.updateConfig
);

module.exports = router;
