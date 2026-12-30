import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const registerSchema = z
  .object({
    firstName: z.string().trim().min(1).max(80).optional(),
    lastName: z.string().trim().max(80).optional(),
    name: z.string().trim().min(2).max(160).optional(),
    email: z.string().trim().email('Valid email is required'),
    phone: z.string().trim().optional(),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    companyName: z.string().trim().max(150).optional(),
    vatNumber: z.string().trim().max(60).optional(),
    role: z.enum(['DRIVER', 'CUSTOMER']).default('CUSTOMER'),
  })
  .refine((d) => Boolean(d.firstName || d.name), {
    message: 'First name (or full name) is required',
    path: ['firstName'],
  });

const parseJsonOrValue = (val: unknown) => {
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return val;
    }
  }
  return val;
};

const toBool = (val: unknown) => {
  if (val === 'true' || val === true) return true;
  if (val === 'false' || val === false) return false;
  return val;
};

export const operatorRegisterSchema = z.object({
  // Step 1: Company & Plan
  companyName: z.string().trim().min(2, 'Company name is required'),
  vatNumber: z.string().trim().min(2, 'Company registration or VAT number is required'),
  companyAddress: z.string().trim().optional(),
  city: z.string().trim().default('Brussels'),
  country: z.string().trim().default('Belgium'),
  alsoDriver: z.preprocess(toBool, z.boolean()).default(false),
  plan: z.enum(['BASIC', 'PRO', 'PREMIUM']).default('BASIC'),

  // Step 2: Account
  name: z.string().trim().min(2, 'Name is required'),
  phone: z.string().trim().optional(),
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),

  // Step 3: Fleet invitations
  vehicleCount: z.coerce.number().int().min(1).max(100).default(1),
  invitedDriverIds: z.preprocess(parseJsonOrValue, z.array(z.string())).default([]),

  // Step 4: License regions
  licenseRegions: z
    .preprocess(
      parseJsonOrValue,
      z.array(
        z.object({
          region: z.enum(['Brussels', 'Flanders', 'Wallonia']),
          dueDate: z.string().optional(),
        })
      )
    )
    .default([]),

  // Step 5: Terms
  acceptedTerms: z.preprocess(
    toBool,
    z.literal(true, {
      errorMap: () => ({ message: 'You must accept the terms and privacy policy.' }),
    })
  ),
});

export const driverRegisterSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().optional().default(''),
  phone: z.string().trim().optional(),
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  hasOperator: z.preprocess(toBool, z.boolean()).default(false),
  operatorId: z.string().trim().optional(),
  acceptedTerms: z.preprocess(
    toBool,
    z.literal(true, {
      errorMap: () => ({ message: 'You must accept the terms and privacy policy.' }),
    })
  ),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required').max(160).optional(),
  email: z.string().trim().email('Valid email is required').optional(),
  phone: z.string().trim().max(30).optional().nullable(),
  gender: z.enum(['Female', 'Male', 'Other']).optional().nullable(),
  companyName: z.string().trim().max(150).optional().nullable(),
  companyAddress: z.string().trim().max(250).optional().nullable(),
  vatNumber: z.string().trim().max(60).optional().nullable(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(6, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  otp: z.string().trim().length(4, 'OTP must be 4 digits'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});
