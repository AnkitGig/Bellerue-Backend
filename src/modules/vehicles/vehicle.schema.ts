import { z } from 'zod';

export const vehicleSchema = z.object({
  plate: z.string().trim().min(1, 'Registration number is required'),
  model: z.string().trim().min(1, 'Brand and model is required'),
  fuel: z.enum(['Diesel', 'Petrol', 'Hybrid', 'Electric']),
  year: z.coerce.number().int().min(1990).max(new Date().getFullYear() + 1),
  seats: z.coerce.number().int().min(1).max(60),
  vehicleType: z.string().trim().min(1),
  categoryId: z.string().trim().min(1).optional().nullable(),
  colour: z.string().trim().min(1),
  insurer: z.string().trim().min(1),
  policyNo: z.string().trim().min(1),
  image: z.string().optional(),
});

export const vehicleStatusSchema = z.object({
  status: z.enum(['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED', 'REUPLOAD_REQUESTED']),
  reason: z.string().optional(),
});
