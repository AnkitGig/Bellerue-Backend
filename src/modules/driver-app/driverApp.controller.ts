import type { Request, Response } from 'express';
import { locationStore } from '../../config/redis';
import { prisma } from '../../config/prisma';
import { getIO } from '../../sockets';
import { dispatchService } from '../dispatch/dispatch.service';
import { notifyUser } from '../notifications/notification.service';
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

  pendingRequests: asyncHandler(async (req: Request, res: Response) => {
    const driverId = req.user!.driverId!;
    const activeOffers = dispatchService.getActiveOfferForDriver(driverId);

    if (activeOffers.length > 0) {
      const trips = await prisma.trip.findMany({
        where: { id: { in: activeOffers.map((o) => o.tripId) }, status: 'REQUESTED' },
        include: {
          category: { select: { id: true, name: true, image: true, minSeats: true, maxSeats: true } },
          customer: { include: { user: { select: { name: true, phone: true } } } },
        },
      });
      const data = trips.map((t) => {
        const offer = activeOffers.find((o) => o.tripId === t.id);
        return {
          ...t,
          round: offer?.round ?? 1,
          distanceKm: offer?.distanceKm ?? null,
          remainingSeconds: offer?.remainingSeconds ?? 20,
        };
      });
      res.status(200).json({ success: true, statusCode: 200, data });
      return;
    }

    // Only return REQUESTED trips that are not currently locked in another driver's dispatch round
    const trips = await prisma.trip.findMany({
      where: { status: 'REQUESTED' },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        category: { select: { id: true, name: true, image: true, minSeats: true, maxSeats: true } },
      },
    });
    const available = trips.filter((t) => !dispatchService.isTripActivelyDispatched(t.id));
    res.status(200).json({ success: true, statusCode: 200, data: available });
  }),

  rejectRide: asyncHandler(async (req: Request, res: Response) => {
    const driverId = req.user!.driverId!;
    const tripId = String(req.params.tripId);
    const result = await dispatchService.rejectCurrentDriver(tripId, driverId);
    if (!result.advanced) {
      throw new ApiError(409, result.reason || 'Unable to reject this ride request.');
    }
    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Ride rejected. Dispatching to next nearest driver.',
      data: result,
    });
  }),

  acceptRide: asyncHandler(async (req: Request, res: Response) => {
    const driverId = req.user!.driverId!;
    const trip = await prisma.trip.findUnique({
      where: { id: String(req.params.tripId) },
      include: { customer: { select: { userId: true } } },
    });
    if (!trip || trip.status !== 'REQUESTED') {
      throw new ApiError(409, 'Ride is no longer available.');
    }

    // Stop dispatch timer immediately so no other driver receives this ride
    dispatchService.stopDispatch(trip.id);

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
      include: {
        category: { select: { id: true, name: true, image: true, minSeats: true, maxSeats: true } },
        driver: { include: { user: { select: { name: true, phone: true, avatar: true } } } },
        vehicle: true,
      },
    });

    if (trip.customer?.userId) {
      const driverName = updated.driver?.user?.name ?? 'Your driver';
      const vehicleInfo = updated.vehicle ? ` (${updated.vehicle.model} · ${updated.vehicle.plate})` : '';
      void notifyUser({
        userId: trip.customer.userId,
        type: 'RIDE_ACCEPTED',
        title: 'Driver Accepted Your Ride',
        message: `${driverName}${vehicleInfo} is on the way.`,
      });
    }

    const io = getIO();
    if (io) {
      if (trip.customer?.userId) {
        io.to(`user:${trip.customer.userId}`).emit('ride:accepted', updated);
      }
      io.to(`trip:${trip.id}`).emit('ride:accepted', updated);
    }

    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Ride accepted successfully',
      data: updated,
    });
  }),

  updateRideStatus: (status: 'ARRIVED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED') =>
    asyncHandler(async (req: Request, res: Response) => {
      const driverId = req.user!.driverId!;
      const trip = await prisma.trip.findFirst({ where: { id: String(req.params.tripId), driverId } });
      if (!trip) throw new ApiError(404, 'Trip not found.');

      let extra: Record<string, unknown> = {};
      if (status === 'IN_PROGRESS') {
        extra = { startedAt: new Date() };
      } else if (status === 'COMPLETED') {
        const setting = await prisma.platformSetting.findUnique({ where: { id: 'default' } });
        const feeRate = setting?.feeRate ?? 0.05;
        const gross = Number(trip.amount);
        const fee = Math.round(gross * feeRate * 100) / 100;
        const driverEarning = Math.round(gross * 0.75 * 100) / 100;
        extra = { platformFee: fee, driverEarning, completedAt: new Date() };
      } else if (status === 'CANCELLED') {
        extra = { cancelReason: req.body?.reason ?? 'Cancelled by driver' };
      }

      const updated = await prisma.trip.update({
        where: { id: trip.id },
        data: { status, ...extra },
        include: { customer: { select: { userId: true } } },
      });

      if (updated.customer?.userId) {
        const meta: Record<string, { type: 'DRIVER_ARRIVED' | 'TRIP_STARTED' | 'TRIP_COMPLETED' | 'TRIP_CANCELLED'; title: string; message: string }> = {
          ARRIVED: {
            type: 'DRIVER_ARRIVED',
            title: 'Driver Arrived',
            message: `Your driver has arrived at ${trip.pickup}.`,
          },
          IN_PROGRESS: {
            type: 'TRIP_STARTED',
            title: 'Trip Started',
            message: `Your ride to ${trip.destination} has started.`,
          },
          COMPLETED: {
            type: 'TRIP_COMPLETED',
            title: 'Trip Completed',
            message: `Your ride ${trip.code} is completed. Total fare: €${Number(trip.amount).toFixed(2)}.`,
          },
          CANCELLED: {
            type: 'TRIP_CANCELLED',
            title: 'Ride Cancelled',
            message: `Your ride ${trip.code} was cancelled by the driver.`,
          },
        };
        const info = meta[status];
        if (info) {
          void notifyUser({
            userId: updated.customer.userId,
            type: info.type,
            title: info.title,
            message: info.message,
          });
        }
      }

      res.status(200).json({ success: true, statusCode: 200, data: updated });
    }),
};
