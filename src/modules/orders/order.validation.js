const { z } = require('zod');
const { ORDER_STATUS, PAYMENT_METHOD } = require('../../common/constants');

const inlineAddressSchema = z.object({
  recipientName: z.string().trim().min(2),
  recipientPhone: z.string().trim().min(7),
  addressLine1: z.string().trim().min(3),
  addressLine2: z.string().trim().optional(),
  locality: z.string().trim().min(2),
  city: z.string().trim().min(2),
  state: z.string().trim().min(2),
  postalCode: z.string().trim().min(3),
  country: z.string().trim().optional().default('India'),
  coordinates: z
    .array(z.number())
    .length(2)
    .refine(([lng, lat]) => lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90, {
      message: 'Invalid coordinate bounds',
    }),
  deliveryInstructions: z.string().trim().optional(),
});

const addressRefOrInlineSchema = z.union([
  z.object({ addressId: z.string().min(1) }),
  inlineAddressSchema,
]);

const createOrderSchema = z.object({
  orderType: z.enum(['PARCEL', 'FOOD', 'GROCERY', 'DOCUMENT', 'ECOMMERCE']).default('PARCEL'),
  pickupAddress: addressRefOrInlineSchema,
  dropAddress: addressRefOrInlineSchema,
  packageDetails: z.object({
    weightGrams: z.coerce.number().positive().max(50000),
    packageType: z.string().optional().default('PARCEL'),
    dimensions: z
      .object({
        lengthCm: z.number().nonnegative().optional(),
        widthCm: z.number().nonnegative().optional(),
        heightCm: z.number().nonnegative().optional(),
      })
      .optional(),
    isFragile: z.boolean().optional().default(false),
    specialInstructions: z.string().optional(),
  }),
  pricingQuoteId: z.string().optional(),
  paymentMethod: z.nativeEnum(PAYMENT_METHOD).default(PAYMENT_METHOD.COD),
  scheduledAt: z.string().datetime().optional(),
  idempotencyKey: z.string().optional(),
  items: z
    .array(
      z.object({
        name: z.string().min(1),
        quantity: z.number().int().positive(),
        priceMinorUnits: z.number().int().nonnegative().optional(),
        weightGrams: z.number().nonnegative().optional(),
      })
    )
    .optional(),
});

const confirmOrderSchema = z.object({
  paymentMethod: z.nativeEnum(PAYMENT_METHOD).optional(),
});

const cancelOrderSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Cancellation reason must be at least 3 characters long')
    .max(300),
});

const orderQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.nativeEnum(ORDER_STATUS).optional(),
  orderType: z.string().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

module.exports = {
  createOrderSchema,
  confirmOrderSchema,
  cancelOrderSchema,
  orderQuerySchema,
};
