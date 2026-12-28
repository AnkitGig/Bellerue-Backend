import { z } from 'zod';

export const assignVehicleSchema = z.object({
  driverId: z.string().min(1),
  vehicleId: z.string().min(1),
  start: z.string().min(1),
  end: z.string().optional().nullable(),
});
