const { Router } = require('express');
const dispatchController = require('./dispatch.controller');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const { ROLES } = require('../../common/constants');

const router = Router();

// Dispatch order
router.post('/orders/:id/dispatch', authenticate, dispatchController.dispatch);

// Delivery offer interactions
router.get('/deliveries/:id/offers', authenticate, dispatchController.getOffers);
router.post('/deliveries/:id/accept', authenticate, dispatchController.accept);
router.post('/deliveries/:id/reject', authenticate, dispatchController.reject);

// Admin manual reassignment
router.post(
  '/admin/deliveries/:id/reassign',
  authenticate,
  authorize(ROLES.ADMIN),
  dispatchController.reassign
);

module.exports = router;
