const { Router } = require('express');
const deliveryController = require('./delivery.controller');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const { ROLES } = require('../../common/constants');

const router = Router();

// All delivery endpoints require authentication
router.use(authenticate);

router.get('/:id', deliveryController.getById);
router.get('/:id/tracking', deliveryController.getTracking);
router.get('/:id/history', deliveryController.getHistory);
router.get('/:id/otp', deliveryController.getDeliveryOtp);

// Rider lifecycle progression actions
router.post(
  '/:id/arrive-pickup',
  authorize(ROLES.RIDER, ROLES.ADMIN),
  deliveryController.arrivePickup
);

router.post(
  '/:id/confirm-pickup',
  authorize(ROLES.RIDER, ROLES.ADMIN),
  deliveryController.confirmPickup
);

router.post(
  '/:id/start-transit',
  authorize(ROLES.RIDER, ROLES.ADMIN),
  deliveryController.startTransit
);

router.post(
  '/:id/arrive-dropoff',
  authorize(ROLES.RIDER, ROLES.ADMIN),
  deliveryController.arriveDropoff
);

router.post(
  '/:id/proof-of-delivery',
  authorize(ROLES.RIDER, ROLES.ADMIN),
  deliveryController.verifyProofOfDelivery
);

// Failure, Cancellation and Return workflows
router.post('/:id/fail', authorize(ROLES.RIDER, ROLES.ADMIN), deliveryController.fail);

router.post('/:id/return', authorize(ROLES.RIDER, ROLES.ADMIN), deliveryController.initiateReturn);

router.post(
  '/:id/complete-return',
  authorize(ROLES.RIDER, ROLES.ADMIN),
  deliveryController.completeReturn
);

module.exports = router;
