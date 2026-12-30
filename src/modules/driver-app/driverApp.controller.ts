import type { Request, Response } from 'express';
import { locationStore } from '../../config/redis';
import { prisma } from '../../config/prisma';
import { getIO } from '../../sockets';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';

function parseCoord(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export const driverAppController = {
  toggleOnline: asyncHandler(async (req: Request, res: Response) => {
    const driverId = req.user!.driverId;
    if (!driverId) throw new ApiError(403, 'Driver account required.');
    const isOnline = Boolean(req.body?.isOnline);
    const lat = parseCoord(req.body?.lat);
    const lng = parseCoord(req.body?.lng);
    const heading = parseCoord(req.body?.heading);

    const data: Record<string, unknown> = { isOnline };
    if (isOnline && lat !== null && lng !== null) {
      data.currentLat = lat;
      data.currentLng = lng;
      data.heading = heading;
      data.lastLocationAt = new Date();
    }

    const driver = await prisma.driver.update({ where: { id: driverId }, data: data as any });

    if (isOnline && lat !== null && lng !== null) {
      const loc = { driverId, lat, lng, heading: heading ?? undefined, updatedAt: Date.now() };
      locationStore.set(loc);
      getIO()?.to('role:SUPER_ADMIN').emit('driver:location:update', loc);
    } else if (!isOnline) {
      locationStore.remove(driverId);
    }

    res.status(200).json({
      success: true,
      statusCode: 200,
      message: isOnline ? 'Driver is now online' : 'Driver is now offline',
      data: driver,
    });
  }),

  updateLocation: asyncHandler(async (req: Request, res: Response) => {
    const driverId = req.user!.driverId;
    if (!driverId) throw new ApiError(403, 'Driver account required.');

    const lat = parseCoord(req.body?.lat);
    const lng = parseCoord(req.body?.lng);
    const heading = parseCoord(req.body?.heading);

    if (lat === null || lng === null || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new ApiError(400, 'Valid lat and lng coordinates are required.');
    }

    const now = new Date();
    await prisma.driver.update({
      where: { id: driverId },
      data: {
        currentLat: lat,
        currentLng: lng,
        heading,
        lastLocationAt: now,
      },
    });

    const loc = {
      driverId,
      lat,
      lng,
      heading: heading ?? undefined,
      updatedAt: now.getTime(),
    };
    locationStore.set(loc);

    const io = getIO();
    if (io) {
      io.to('role:SUPER_ADMIN').emit('driver:location:update', loc);
      const activeTrip = await prisma.trip.findFirst({
        where: { driverId, status: { in: ['ACCEPTED', 'ARRIVED', 'IN_PROGRESS'] } },
        select: { id: true },
      });
      if (activeTrip) {
        io.to(`trip:${activeTrip.id}`).emit('driver:location:update', loc);
      }
    }

    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Location updated successfully',
      data: loc,
    });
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
