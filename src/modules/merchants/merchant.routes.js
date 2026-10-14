const { Router } = require('express');
const merchantController = require('./merchant.controller');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const { ROLES } = require('../../common/constants');

const router = Router();

// Public catalog view
router.get('/products/:id', merchantController.getProductById);

// Authenticated Merchant endpoints
router.post('/merchants/register', authenticate, merchantController.register);
router.get('/merchants/me', authenticate, merchantController.getMe);
router.patch('/merchants/me', authenticate, merchantController.updateMe);

// Merchant order management
router.get(
  '/merchants/orders',
  authenticate,
  authorize(ROLES.MERCHANT, ROLES.ADMIN),
  merchantController.getOrders
);
router.post(
  '/merchants/orders/:id/accept',
  authenticate,
  authorize(ROLES.MERCHANT, ROLES.ADMIN),
  merchantController.acceptOrder
);
router.post(
  '/merchants/orders/:id/reject',
  authenticate,
  authorize(ROLES.MERCHANT, ROLES.ADMIN),
  merchantController.rejectOrder
);

// Catalog management
router.post(
  '/merchants/products',
  authenticate,
  authorize(ROLES.MERCHANT, ROLES.ADMIN),
  merchantController.createProduct
);
router.get(
  '/merchants/products',
  authenticate,
  authorize(ROLES.MERCHANT, ROLES.ADMIN),
  merchantController.getProducts
);
router.patch(
  '/merchants/products/:id',
  authenticate,
  authorize(ROLES.MERCHANT, ROLES.ADMIN),
  merchantController.updateProduct
);
router.delete(
  '/merchants/products/:id',
  authenticate,
  authorize(ROLES.MERCHANT, ROLES.ADMIN),
  merchantController.deleteProduct
);

module.exports = router;
