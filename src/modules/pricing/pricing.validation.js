const { z } = require('zod');
const { VEHICLE_TYPE } = require('../../common/constants');

const quoteRequestSchema = z.object({
  origin: z
    .array(z.number())
    .length(2, 'Origin must be [longitude, latitude]')
    .refine(([lng, lat]) => lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90, {
      message: 'Invalid origin coordinates',
    }),
  destination: z
    .array(z.number())
    .length(2, 'Destination must be [longitude, latitude]')
    .refine(([lng, lat]) => lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90, {
      message: 'Invalid destination coordinates',
    }),
  packageWeightGrams: z.coerce
    .number()
    .positive('Package weight must be positive')
    .max(50000, 'Max package weight is 50kg'),
  vehicleType: z.nativeEnum(VEHICLE_TYPE).optional().default(VEHICLE_TYPE.MOTORCYCLE),
});

const updatePricingConfigSchema = z.object({
  baseFareMinorUnits: z.number().nonnegative().optional(),
  perKmRateMinorUnits: z.number().nonnegative().optional(),
  perKgRateMinorUnits: z.number().nonnegative().optional(),
  minimumFeeMinorUnits: z.number().nonnegative().optional(),
  maximumFeeMinorUnits: z.number().nonnegative().optional(),
  handlingFeeMinorUnits: z.number().nonnegative().optional(),
  surgeMultiplier: z.number().min(1.0).max(5.0).optional(),
  taxRatePercentage: z.number().min(0).max(100).optional(),
  maxServiceDistanceKm: z.number().positive().optional(),
});

module.exports = {
  quoteRequestSchema,
  updatePricingConfigSchema,
};
