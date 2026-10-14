const { Router } = require('express');
const orderController = require('./order.controller');
const authenticate = require('../../middleware/authenticate');
const validate = require('../../middleware/validate');
const requireIdempotency = require('../../middleware/requireIdempotency');
const {
  createOrderSchema,
  confirmOrderSchema,
  cancelOrderSchema,
  orderQuerySchema,
} = require('./order.validation');

const router = Router();

// All order endpoints require authentication
router.use(authenticate);

router.post(
  '/',
  requireIdempotency('createOrder'),
  validate({ body: createOrderSchema }),
  orderController.create
);

router.get('/', validate({ query: orderQuerySchema }), orderController.getAll);

router.get('/number/:orderNumber', orderController.getByNumber);

router.get('/:id', orderController.getById);

router.post(
  '/:id/confirm',
  requireIdempotency('confirmOrder'),
  validate({ body: confirmOrderSchema }),
  orderController.confirm
);

router.post('/:id/cancel', validate({ body: cancelOrderSchema }), orderController.cancel);

router.get('/:id/timeline', orderController.getTimeline);

module.exports = router;
