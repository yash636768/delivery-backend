const Review = require('./review.model');
const Delivery = require('../deliveries/delivery.model');
const Rider = require('../riders/rider.model');
const {
  NotFoundError,
  ForbiddenError,
  ConflictError,
  BadRequestError,
} = require('../../common/errors/AppError');
const { DELIVERY_STATUS } = require('../../common/constants');

class ReviewService {
  async createReview(customerId, deliveryId, { rating, comment }) {
    if (!rating || rating < 1 || rating > 5) {
      throw new BadRequestError('Rating must be an integer between 1 and 5');
    }

    const delivery = await Delivery.findById(deliveryId).populate('orderId');
    if (!delivery) {
      throw new NotFoundError('Delivery not found');
    }

    if (delivery.orderId.customerId.toString() !== customerId.toString()) {
      throw new ForbiddenError('Only the customer who ordered this delivery can submit a review');
    }

    if (delivery.deliveryStatus !== DELIVERY_STATUS.DELIVERED) {
      throw new BadRequestError('Only completed deliveries can be reviewed');
    }

    const existingReview = await Review.findOne({ deliveryId });
    if (existingReview) {
      throw new ConflictError('A review has already been submitted for this delivery');
    }

    const review = await Review.create({
      orderId: delivery.orderId._id,
      deliveryId: delivery._id,
      customerId,
      riderId: delivery.riderId,
      rating: Number(rating),
      comment,
    });

    // Safely recalculate rider aggregate rating
    if (delivery.riderId) {
      const rider = await Rider.findById(delivery.riderId);
      if (rider) {
        const currentCount = rider.totalRatingsCount || 0;
        const currentRating = rider.rating || 5.0;
        const newCount = currentCount + 1;
        const newRating = Number(((currentRating * currentCount + rating) / newCount).toFixed(2));

        rider.rating = newRating;
        rider.totalRatingsCount = newCount;
        await rider.save();
      }
    }

    return review;
  }

  async getRiderReviews(riderId, query = {}) {
    const page = Math.max(1, parseInt(query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 20));
    const skip = (page - 1) * limit;

    const [reviews, total] = await Promise.all([
      Review.find({ riderId })
        .populate('customerId', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Review.countDocuments({ riderId }),
    ]);

    return {
      reviews,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}

module.exports = new ReviewService();
