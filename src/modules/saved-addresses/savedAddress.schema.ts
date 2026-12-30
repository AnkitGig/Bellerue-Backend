import { z } from 'zod';

export const addressCategoryEnum = z.enum(['Home', 'Work', 'Airport', 'Other']);

export const createSavedAddressSchema = z.object({
  category: addressCategoryEnum.default('Other'),
  label: z.string().trim().min(1, 'Label is required').max(100),
  address: z.string().trim().min(2, 'Full address is required').max(300),
  lat: z.coerce.number().min(-90).max(90).optional().nullable(),
  lng: z.coerce.number().min(-180).max(180).optional().nullable(),
});

export const updateSavedAddressSchema = createSavedAddressSchema.partial();
