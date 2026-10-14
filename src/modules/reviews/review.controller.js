const reviewService = require('./review.service');
const { sendSuccess } = require('../../common/utils/response');

class ReviewController {
  async create(req, res, next) {
    try {
      const review = await reviewService.createReview(req.user._id, req.params.id, req.body);
      return sendSuccess(res, 201, 'Review submitted successfully', { review });
    } catch (error) {
      return next(error);
    }
  }

  async getRiderReviews(req, res, next) {
    try {
      const result = await reviewService.getRiderReviews(req.params.id, req.query);
      return sendSuccess(
        res,
        200,
        'Rider reviews retrieved successfully',
        { reviews: result.reviews },
        result.pagination
      );
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = new ReviewController();
