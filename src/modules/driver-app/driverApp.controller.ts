import type { Request, Response } from 'express';
import { locationStore } from '../../config/redis';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';

export const driverAppController = {
  toggleOnline: asyncHandler(async (req: Request, res: Response) => {
    const driverId = req.user!.driverId!;
    const isOnline = Boolean(req.body.isOnline);
    const driver = await prisma.driver.update({ where: { id: driverId }, data: { isOnline } });
    if (!isOnline) locationStore.remove(driverId);
    res.json({ success: true, data: driver });
  }),

  updateLocation: asyncHandler(async (req: Request, res: Response) => {
    const driverId = req.user!.driverId!;
    const loc = {
      driverId,
      lat: Number(req.body.lat),
      lng: Number(req.body.lng),
      heading: req.body.heading ? Number(req.body.heading) : undefined,
      updatedAt: Date.now(),
    };
    locationStore.set(loc);
    res.json({ success: true, data: loc });
  }),

  pendingRequests: asyncHandler(async (_req: Request, res: Response) => {
    const trips = await prisma.trip.findMany({
      where: { status: 'REQUESTED' },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    res.json({ success: true, data: trips });
  }),

  acceptRide: asyncHandler(async (req: Request, res: Response) => {
    const driverId = req.user!.driverId!;
    const trip = await prisma.trip.findUnique({ where: { id: String(req.params.tripId) } });
    if (!trip || trip.status !== 'REQUESTED') {
      throw new ApiError(409, 'Ride is no longer available.');
    }
    const activeAssignment = await prisma.assignment.findFirst({
      where: { driverId, start: { lte: new Date() }, OR: [{ end: null }, { end: { gt: new Date() } }] },
    });
    const updated = await prisma.trip.update({
      where: { id: trip.id },
      data: {
        driverId,
        operatorId: activeAssignment?.operatorId ?? trip.operatorId,
        vehicleId: activeAssignment?.vehicleId ?? trip.vehicleId,
        status: 'ACCEPTED',
      },
    });
    res.json({ success: true, data: updated });
  }),

  updateRideStatus: (status: 'ARRIVED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED') =>
    asyncHandler(async (req: Request, res: Response) => {
      const driverId = req.user!.driverId!;
      const trip = await prisma.trip.findFirst({ where: { id: String(req.params.tripId), driverId } });
      if (!trip) throw new ApiError(404, 'Trip not found.');

      let extra: Record<string, unknown> = {};
      if (status === 'COMPLETED') {
        const setting = await prisma.platformSetting.findUnique({ where: { id: 'default' } });
        const feeRate = setting?.feeRate ?? 0.05;
        const gross = Number(trip.amount);
        const fee = Math.round(gross * feeRate * 100) / 100;
        const driverEarning = Math.round(gross * 0.75 * 100) / 100;
        extra = { platformFee: fee, driverEarning };
      } else if (status === 'CANCELLED') {
        extra = { cancelReason: req.body.reason ?? 'Cancelled by driver' };
      }

      const updated = await prisma.trip.update({
        where: { id: trip.id },
        data: { status, ...extra },
      });
      res.json({ success: true, data: updated });
    }),
};
