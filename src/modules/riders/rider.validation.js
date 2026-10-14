const { z } = require('zod');
const {
  VEHICLE_TYPE,
  RIDER_AVAILABILITY_STATUS,
  RIDER_VERIFICATION_STATUS,
} = require('../../common/constants');

const riderRegisterSchema = z.object({
  vehicleType: z.nativeEnum(VEHICLE_TYPE).default(VEHICLE_TYPE.MOTORCYCLE),
  vehicleRegistration: z.string().trim().min(3).max(30),
  licenseNumber: z.string().trim().min(3).max(50).optional(),
});

const updateRiderProfileSchema = z.object({
  vehicleType: z.nativeEnum(VEHICLE_TYPE).optional(),
  vehicleRegistration: z.string().trim().min(3).max(30).optional(),
  licenseNumber: z.string().trim().min(3).max(50).optional(),
});

const updateAvailabilitySchema = z.object({
  availabilityStatus: z.enum([RIDER_AVAILABILITY_STATUS.ONLINE, RIDER_AVAILABILITY_STATUS.OFFLINE]),
});

const updateLocationSchema = z.object({
  coordinates: z
    .array(z.number())
    .length(2, 'Coordinates must be [longitude, latitude]')
    .refine(([lng, lat]) => lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90, {
      message: 'Invalid coordinate bounds. Longitude [-180, 180], Latitude [-90, 90]',
    }),
  accuracyMeters: z.number().nonnegative().optional(),
  speedKmh: z.number().nonnegative().optional(),
  bearingDegrees: z.number().min(0).max(360).optional(),
  timestamp: z.union([z.string().datetime(), z.number()]).optional(),
});

const adminUpdateVerificationSchema = z.object({
  verificationStatus: z.enum([
    RIDER_VERIFICATION_STATUS.APPROVED,
    RIDER_VERIFICATION_STATUS.REJECTED,
    RIDER_VERIFICATION_STATUS.SUSPENDED,
  ]),
  note: z.string().trim().optional(),
});

const adminUpdateRiderStatusSchema = z.object({
  maximumConcurrentDeliveries: z.number().int().min(1).max(5).optional(),
  availabilityStatus: z.nativeEnum(RIDER_AVAILABILITY_STATUS).optional(),
});

const riderQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  verificationStatus: z.nativeEnum(RIDER_VERIFICATION_STATUS).optional(),
  availabilityStatus: z.nativeEnum(RIDER_AVAILABILITY_STATUS).optional(),
  vehicleType: z.nativeEnum(VEHICLE_TYPE).optional(),
});

module.exports = {
  riderRegisterSchema,
  updateRiderProfileSchema,
  updateAvailabilitySchema,
  updateLocationSchema,
  adminUpdateVerificationSchema,
  adminUpdateRiderStatusSchema,
  riderQuerySchema,
};
