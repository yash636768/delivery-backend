const { randomUUID } = require('crypto');
const PricingConfiguration = require('./pricingConfiguration.model');
const PricingQuote = require('./pricingQuote.model');
const {
  calculateStraightLineDistance,
  estimateTravelDuration,
} = require('../../common/utils/distance');
const { BadRequestError, NotFoundError } = require('../../common/errors/AppError');

class PricingService {
  constructor() {
    this._cachedConfig = null;
    this._cacheExpiry = 0;
    this._cacheTtlMs = 5 * 60 * 1000; // 5 minutes TTL
  }

  clearConfigCache() {
    this._cachedConfig = null;
    this._cacheExpiry = 0;
  }

  async getOrInitConfig() {
    if (this._cachedConfig && Date.now() < this._cacheExpiry) {
      return this._cachedConfig;
    }

    let config = await PricingConfiguration.findOne({ isActive: true });
    if (!config) {
      config = await PricingConfiguration.create({
        currency: 'INR',
        baseFareMinorUnits: 4000,
        perKmRateMinorUnits: 1200,
        perKgRateMinorUnits: 500,
        minimumFeeMinorUnits: 5000,
        maximumFeeMinorUnits: 100000,
        handlingFeeMinorUnits: 1000,
        surgeMultiplier: 1.0,
        taxRatePercentage: 18,
        maxServiceDistanceKm: 50,
        isActive: true,
      });
    }

    this._cachedConfig = config;
    this._cacheExpiry = Date.now() + this._cacheTtlMs;
    return config;
  }

  async updateConfig(updates) {
    const config = await this.getOrInitConfig();
    Object.assign(config, updates);
    await config.save();
    this._cachedConfig = config;
    this._cacheExpiry = Date.now() + this._cacheTtlMs;
    return config;
  }

  async calculateQuote({ customerId, origin, destination, packageWeightGrams, vehicleType }) {
    const config = await this.getOrInitConfig();

    const { meters: distanceMeters, kilometers: distanceKm } = calculateStraightLineDistance(
      origin,
      destination
    );

    if (distanceKm > config.maxServiceDistanceKm) {
      throw new BadRequestError(
        `Delivery distance (${distanceKm} km) exceeds maximum supported service distance of ${config.maxServiceDistanceKm} km`
      );
    }

    const estimatedDurationSeconds = estimateTravelDuration(distanceMeters, vehicleType);

    // 1. Base fare
    const baseFareMinorUnits = config.baseFareMinorUnits;

    // 2. Distance charge
    const distanceChargeMinorUnits = Math.round(distanceKm * config.perKmRateMinorUnits);

    // 3. Weight charge (extra charge for weight over 1000g)
    let weightChargeMinorUnits = 0;
    if (packageWeightGrams > 1000) {
      const extraKg = Math.ceil((packageWeightGrams - 1000) / 1000);
      weightChargeMinorUnits = extraKg * config.perKgRateMinorUnits;
    }

    // 4. Handling fee
    const handlingFeeMinorUnits = config.handlingFeeMinorUnits;

    // 5. Raw Subtotal before clamps
    const rawSubtotal =
      baseFareMinorUnits +
      distanceChargeMinorUnits +
      weightChargeMinorUnits +
      handlingFeeMinorUnits;

    // 6. Apply Min and Max clamps
    const clampedSubtotal = Math.min(
      Math.max(rawSubtotal, config.minimumFeeMinorUnits),
      config.maximumFeeMinorUnits
    );

    // 7. Apply surge multiplier
    const surgeMultiplier = config.surgeMultiplier;
    const subtotalWithSurge = Math.round(clampedSubtotal * surgeMultiplier);

    // 8. Calculate tax
    const taxMinorUnits = Math.round(subtotalWithSurge * (config.taxRatePercentage / 100));

    // 9. Total amount
    const totalMinorUnits = subtotalWithSurge + taxMinorUnits;

    const breakdown = {
      baseFareMinorUnits,
      distanceChargeMinorUnits,
      weightChargeMinorUnits,
      handlingFeeMinorUnits,
      surgeMultiplier,
      subtotalMinorUnits: subtotalWithSurge,
      taxMinorUnits,
      discountMinorUnits: 0,
      totalMinorUnits,
    };

    const quoteId = randomUUID();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes TTL

    const quote = await PricingQuote.create({
      quoteId,
      customerId,
      origin,
      destination,
      distanceMeters,
      distanceKm,
      estimatedDurationSeconds,
      packageWeightGrams,
      breakdown,
      currency: config.currency,
      expiresAt,
    });

    return quote;
  }

  async validateAndLockQuote(quoteId, customerId) {
    // 1. Atomic claim: find and lock as used in a single operation to prevent TOCTOU race conditions
    const quote = await PricingQuote.findOneAndUpdate(
      {
        quoteId,
        customerId,
        isUsed: false,
        expiresAt: { $gt: new Date() },
      },
      {
        $set: { isUsed: true },
      },
      { new: true }
    );

    if (quote) {
      return quote;
    }

    // 2. Fallback check for informative error reporting if atomic update didn't match
    const existing = await PricingQuote.findOne({ quoteId });
    if (!existing) {
      throw new NotFoundError('Pricing quote not found');
    }

    if (existing.customerId.toString() !== customerId.toString()) {
      throw new BadRequestError('Pricing quote belongs to a different customer');
    }

    if (existing.isUsed) {
      throw new BadRequestError('Pricing quote has already been used');
    }

    if (new Date() > existing.expiresAt) {
      throw new BadRequestError('Pricing quote has expired. Please generate a new quote.');
    }

    throw new BadRequestError('Pricing quote could not be claimed');
  }
}

module.exports = new PricingService();
