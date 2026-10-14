const { Router } = require('express');
const paymentController = require('./payment.controller');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const { ROLES } = require('../../common/constants');

const router = Router();

// All payment routes require authentication
router.use(authenticate);

router.post('/create', paymentController.create);
router.get('/:id', paymentController.getById);
router.post('/:id/verify', paymentController.verify);
router.post('/:id/refund', authorize(ROLES.ADMIN), paymentController.refund);

module.exports = router;
