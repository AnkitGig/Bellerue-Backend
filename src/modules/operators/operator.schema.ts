import { z } from 'zod';

export const createOperatorSchema = z.object({
  name: z.string().min(2),
  contact: z.string().min(2),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  vat: z.string().regex(/^BE [01]\d{3}\.\d{3}\.\d{3}$/, 'VAT must match BE 0123.456.789'),
  regNo: z.string().optional(),
  address: z.string().optional(),
  postalCode: z.string().optional(),
  city: z.string().min(2),
  country: z.string().default('Belgium'),
  website: z.string().url().optional(),
  description: z.string().optional(),
});

export const updateOperatorStatusSchema = z.object({
  status: z.enum(['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED', 'REUPLOAD_REQUESTED']),
  reason: z.string().optional(),
});
