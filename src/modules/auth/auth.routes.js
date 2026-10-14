const { Router } = require('express');
const authController = require('./auth.controller');
const validate = require('../../middleware/validate');
const authenticate = require('../../middleware/authenticate');
const { authLimiter } = require('../../middleware/rateLimiter');
const {
  registerSchema,
  loginSchema,
  refreshSchema,
  logoutSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} = require('./auth.validation');

const router = Router();

router.post('/register', authLimiter, validate({ body: registerSchema }), authController.register);

router.post('/login', authLimiter, validate({ body: loginSchema }), authController.login);

router.post('/refresh', validate({ body: refreshSchema }), authController.refresh);

router.post(
  '/logout',
  validate({ body: logoutSchema }),
  // Allow authenticated logout or unauthenticated logout with refreshToken in body
  (req, res, next) => {
    if (req.headers.authorization) {
      return authenticate(req, res, next);
    }
    return next();
  },
  authController.logout
);

router.post('/logout-all', authenticate, authController.logoutAll);

router.get('/me', authenticate, authController.getMe);

router.post(
  '/change-password',
  authenticate,
  validate({ body: changePasswordSchema }),
  authController.changePassword
);

router.post(
  '/forgot-password',
  authLimiter,
  validate({ body: forgotPasswordSchema }),
  authController.forgotPassword
);

router.post(
  '/reset-password',
  authLimiter,
  validate({ body: resetPasswordSchema }),
  authController.resetPassword
);

module.exports = router;
