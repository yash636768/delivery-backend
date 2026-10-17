const { Router } = require('express');
const notificationController = require('./notification.controller');
const authenticate = require('../../middleware/authenticate');

const router = Router();

// All notification endpoints require authentication
router.use(authenticate);

router.get('/', notificationController.getAll);
router.get('/unread-count', notificationController.getUnreadCount);
router.patch('/:id/read', notificationController.markAsRead);
router.post('/read-all', notificationController.markAllAsRead);

module.exports = router;
