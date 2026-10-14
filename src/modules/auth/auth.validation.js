const { z } = require('zod');
const { ROLES } = require('../../common/constants');

const passwordPattern = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters long').max(100),
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  phone: z.string().trim().min(7, 'Phone number too short').max(20, 'Phone number too long'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .regex(passwordPattern, 'Password must contain at least one letter and one number'),
  role: z
    .enum([ROLES.CUSTOMER, ROLES.RIDER, ROLES.MERCHANT], {
      errorMap: () => ({
        message: 'Public registration only permits CUSTOMER, RIDER, or MERCHANT roles',
      }),
    })
    .default(ROLES.CUSTOMER),
});

const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

const logoutSchema = z.object({
  refreshToken: z.string().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters long')
    .regex(passwordPattern, 'New password must contain at least one letter and one number'),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase(),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters long')
    .regex(passwordPattern, 'New password must contain at least one letter and one number'),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
});

module.exports = {
  registerSchema,
  loginSchema,
  refreshSchema,
  logoutSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateProfileSchema,
};
