const { Router } = require('express');
const userController = require('./user.controller');
const authenticate = require('../../middleware/authenticate');
const validate = require('../../middleware/validate');
const { updateProfileSchema } = require('../auth/auth.validation');

const router = Router();

router.patch('/me', authenticate, validate({ body: updateProfileSchema }), userController.updateMe);

module.exports = router;
