import type { Request, Response } from 'express';
import { locationStore } from '../../config/redis';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';

export const bookingController = {
  estimate: asyncHandler(async (req: Request, res: Response) => {
    const km = Math.max(1, Number(req.body.km) || 8);
    const baseFare = 5;
    const distanceFare = Math.round(km * 2.1 * 100) / 100;
    const total = Math.round((baseFare + distanceFare) * 100) / 100;
    res.json({
      success: true,
      data: { km, baseFare, distanceFare, estimatedFare: total, currency: 'EUR', etaMinutes: Math.max(4, Math.round(km * 1.8)) },
    });
  }),

  nearbyDrivers: asyncHandler(async (_req: Request, res: Response) => {
    res.json({ success: true, data: locationStore.getAll() });
  }),

  requestRide: asyncHandler(async (req: Request, res: Response) => {
    const customerId = req.user!.customerId;
    if (!customerId) throw new ApiError(403, 'Customer account required.');
    const km = Math.max(1, Number(req.body.km) || 5);
    const amount = Math.round((5 + km * 2.1) * 100) / 100;
    const count = await prisma.trip.count();
    const code = `TR-${2500 + count + 1}`;
    const trip = await prisma.trip.create({
      data: {
        code,
        customerId,
        pickup: req.body.pickup,
        destination: req.body.destination,
        pickupLat: req.body.pickupLat ?? null,
        pickupLng: req.body.pickupLng ?? null,
        destLat: req.body.destLat ?? null,
        destLng: req.body.destLng ?? null,
        km,
        amount,
        status: 'REQUESTED',
      },
    });
    res.status(201).json({ success: true, data: trip });
  }),

  activeRide: asyncHandler(async (req: Request, res: Response) => {
    const trip = await prisma.trip.findFirst({
      where: {
        customerId: req.user!.customerId!,
        status: { in: ['REQUESTED', 'ACCEPTED', 'ARRIVED', 'IN_PROGRESS'] },
      },
      orderBy: { createdAt: 'desc' },
      include: { driver: { include: { user: { select: { name: true, phone: true } } } }, vehicle: true },
    });
    res.json({ success: true, data: trip });
  }),

  cancelRide: asyncHandler(async (req: Request, res: Response) => {
    const trip = await prisma.trip.findFirst({
      where: { id: String(req.params.tripId), customerId: req.user!.customerId! },
    });
    if (!trip) throw new ApiError(404, 'Trip not found.');
    const updated = await prisma.trip.update({
      where: { id: trip.id },
      data: { status: 'CANCELLED', cancelReason: req.body.reason ?? 'Cancelled by customer' },
    });
    res.json({ success: true, data: updated });
  }),
};
