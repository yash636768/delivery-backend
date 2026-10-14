const { Router } = require('express');
const addressController = require('./address.controller');
const authenticate = require('../../middleware/authenticate');
const validate = require('../../middleware/validate');
const { addressBodySchema, updateAddressBodySchema } = require('./address.validation');

const router = Router();

// All address routes require authentication
router.use(authenticate);

router.post('/', validate({ body: addressBodySchema }), addressController.create);
router.get('/', addressController.getAll);
router.get('/:id', addressController.getById);
router.patch('/:id', validate({ body: updateAddressBodySchema }), addressController.update);
router.delete('/:id', addressController.remove);

module.exports = router;
