const { z } = require('zod');

const addressBodySchema = z.object({
  label: z.string().trim().max(50).optional().default('Home'),
  recipientName: z.string().trim().min(2, 'Recipient name is required').max(100),
  recipientPhone: z.string().trim().min(7, 'Recipient phone is required').max(20),
  addressLine1: z.string().trim().min(3, 'Address line 1 is required').max(200),
  addressLine2: z.string().trim().max(200).optional(),
  locality: z.string().trim().min(2, 'Locality is required').max(100),
  city: z.string().trim().min(2, 'City is required').max(100),
  state: z.string().trim().min(2, 'State is required').max(100),
  postalCode: z.string().trim().min(3, 'Postal code is required').max(20),
  country: z.string().trim().max(100).optional().default('India'),
  coordinates: z
    .array(z.number())
    .length(2, 'Coordinates must be an array of [longitude, latitude]')
    .refine(([lng, lat]) => lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90, {
      message: 'Longitude must be between -180 and 180, Latitude between -90 and 90',
    }),
  deliveryInstructions: z.string().trim().max(500).optional(),
  isDefault: z.boolean().optional().default(false),
});

const updateAddressBodySchema = addressBodySchema.partial();

module.exports = {
  addressBodySchema,
  updateAddressBodySchema,
};
