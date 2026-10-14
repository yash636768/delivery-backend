const { Router } = require('express');
const adminController = require('./admin.controller');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const { ROLES } = require('../../common/constants');

const router = Router();

// All admin routes require ADMIN role
router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/dashboard', adminController.getDashboard);
router.get('/orders', adminController.listOrders);
router.get('/deliveries', adminController.listDeliveries);
router.get('/merchants', adminController.listMerchants);
router.patch('/merchants/:id/verification', adminController.updateMerchantVerification);
router.patch('/users/:id/status', adminController.updateUserStatus);
router.get('/analytics', adminController.getAnalytics);
router.get('/audit-logs', adminController.listAuditLogs);

module.exports = router;
