const { Router } = require('express');
const riderController = require('./rider.controller');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const validate = require('../../middleware/validate');
const { locationLimiter } = require('../../middleware/rateLimiter');
const {
  riderRegisterSchema,
  updateRiderProfileSchema,
  updateAvailabilitySchema,
  updateLocationSchema,
  adminUpdateVerificationSchema,
  adminUpdateRiderStatusSchema,
  riderQuerySchema,
} = require('./rider.validation');
const { ROLES } = require('../../common/constants');

const router = Router();

// Rider Self-Service Routes (Authenticated)
router.post(
  '/register',
  authenticate,
  validate({ body: riderRegisterSchema }),
  riderController.register
);

router.get('/me', authenticate, riderController.getMe);

router.patch(
  '/me',
  authenticate,
  validate({ body: updateRiderProfileSchema }),
  riderController.updateMe
);

router.patch(
  '/me/availability',
  authenticate,
  validate({ body: updateAvailabilitySchema }),
  riderController.updateAvailability
);

router.put(
  '/me/location',
  authenticate,
  locationLimiter,
  validate({ body: updateLocationSchema }),
  riderController.updateLocation
);

// Admin Rider Management Routes
router.get(
  '/admin/riders',
  authenticate,
  authorize(ROLES.ADMIN),
  validate({ query: riderQuerySchema }),
  riderController.adminList
);

router.get('/admin/riders/:id', authenticate, authorize(ROLES.ADMIN), riderController.adminGet);

router.patch(
  '/admin/riders/:id/verification',
  authenticate,
  authorize(ROLES.ADMIN),
  validate({ body: adminUpdateVerificationSchema }),
  riderController.adminUpdateVerification
);

router.patch(
  '/admin/riders/:id/status',
  authenticate,
  authorize(ROLES.ADMIN),
  validate({ body: adminUpdateRiderStatusSchema }),
  riderController.adminUpdateStatus
);

module.exports = router;
