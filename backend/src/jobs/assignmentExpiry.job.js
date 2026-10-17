const DeliveryOffer = require('../modules/dispatch/deliveryOffer.model');
const dispatchService = require('../modules/dispatch/dispatch.service');
const { OFFER_STATUS } = require('../common/constants');
const logger = require('../config/logger');

const runAssignmentExpiryJob = async () => {
  try {
    const expiredOffers = await DeliveryOffer.find({
      offerStatus: OFFER_STATUS.PENDING,
      expiresAt: { $lt: new Date() },
    });

    if (expiredOffers.length === 0) return { expiredCount: 0 };

    let expiredCount = 0;
    for (const offer of expiredOffers) {
      offer.offerStatus = OFFER_STATUS.EXPIRED;
      offer.respondedAt = new Date();
      await offer.save();
      expiredCount++;

      logger.info(
        { offerId: offer._id, deliveryId: offer.deliveryId },
        'Offer expired, searching next candidate'
      );
      await dispatchService.findAndOfferNextCandidate(offer.deliveryId);
    }

    return { expiredCount };
  } catch (err) {
    logger.error({ err }, 'Error running assignmentExpiryJob');
    return { error: err.message };
  }
};

module.exports = { runAssignmentExpiryJob };
