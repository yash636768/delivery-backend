const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(5000),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/delivery_management'),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 characters long'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 characters long'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3000,http://localhost:5173')
    .transform((val) => val.split(',').map((origin) => origin.trim())),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DELIVERY_MODE: z.enum(['manual', 'auto']).default('manual'),
  DEFAULT_CURRENCY: z.string().default('INR'),
  DEFAULT_TIMEZONE: z.string().default('Asia/Kolkata'),
  DISPATCH_RADIUS_KM: z.coerce.number().positive().default(5),
  RIDER_LOCATION_MAX_AGE_SECONDS: z.coerce.number().positive().default(120),
  RIDER_OFFER_TTL_SECONDS: z.coerce.number().positive().default(30),
  MAX_ASSIGNMENT_ATTEMPTS: z.coerce.number().positive().default(5),
  TRACKING_HISTORY_INTERVAL_SECONDS: z.coerce.number().positive().default(10),
  MAX_ACTIVE_DELIVERIES_PER_RIDER: z.coerce.number().positive().default(2),
  MOCK_PAYMENTS_ENABLED: z
    .union([z.boolean(), z.string()])
    .transform((val) => val === true || val === 'true')
    .default(true),
  ADMIN_DEFAULT_EMAIL: z.string().email().default('admin@udms.local'),
  ADMIN_DEFAULT_PASSWORD: z.string().min(8).default('AdminSecurePass123!'),
});

let env;
try {
  // If in test environment and secrets aren't set, provide test fallbacks
  if (process.env.NODE_ENV === 'test') {
    process.env.JWT_ACCESS_SECRET =
      process.env.JWT_ACCESS_SECRET || 'test_jwt_access_secret_key_1234567890!';
    process.env.JWT_REFRESH_SECRET =
      process.env.JWT_REFRESH_SECRET || 'test_jwt_refresh_secret_key_0987654321!';
    process.env.LOG_LEVEL = process.env.LOG_LEVEL || 'silent';
  }

  env = envSchema.parse(process.env);
} catch (error) {
  if (error instanceof z.ZodError) {
    const formatted = error.errors.map((err) => `${err.path.join('.')}: ${err.message}`).join(', ');
    throw new Error(`[Configuration Error] Invalid environment variables: ${formatted}`);
  }
  throw error;
}

module.exports = env;
