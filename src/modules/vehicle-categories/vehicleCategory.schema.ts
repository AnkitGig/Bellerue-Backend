import { z } from 'zod';

const boolField = z
  .union([z.boolean(), z.string()])
  .transform((v) => {
    if (typeof v === 'boolean') return v;
    return v === 'true' || v === '1' || v === 'on';
  });

export const createVehicleCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name is required').max(80),
  description: z.string().trim().max(300).optional().nullable(),
  minSeats: z.coerce.number().int().min(1).max(20).default(1),
  maxSeats: z.coerce.number().int().min(1).max(20).default(4),
  baseFare: z.coerce.number().min(0).default(2.5),
  perKm: z.coerce.number().min(0).default(1.8),
  perMin: z.coerce.number().min(0).default(0.35),
  minFare: z.coerce.number().min(0).default(6.0),
  commissionPercent: z.coerce.number().min(0).max(100).default(0),
  sortOrder: z.coerce.number().int().min(0).default(0),
  isActive: boolField.optional().default(true),
});

export const updateVehicleCategorySchema = createVehicleCategorySchema.partial();
