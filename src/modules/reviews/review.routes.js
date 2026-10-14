const { Router } = require('express');
const reviewController = require('./review.controller');
const authenticate = require('../../middleware/authenticate');

const router = Router();

// Submit review for a completed delivery (Customer)
router.post('/deliveries/:id/review', authenticate, reviewController.create);

// Get rider reviews (Public or Authenticated)
router.get('/riders/:id/reviews', reviewController.getRiderReviews);

module.exports = router;
