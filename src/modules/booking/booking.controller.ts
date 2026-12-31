import type { Request, Response } from 'express';
import { locationStore } from '../../config/redis';
import { prisma } from '../../config/prisma';
import { dispatchService } from '../dispatch/dispatch.service';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';

const round2 = (n: number) => Math.round(n * 100) / 100;

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const straightKm = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  // Multiply by 1.25 to approximate real city road distance
  return Math.max(0.5, round2(straightKm * 1.25));
}

function resolveDistanceAndDuration(body: Record<string, any>) {
  const rawKm = body.km !== undefined && body.km !== null ? Number(body.km) : NaN;
  const pLat = body.pickupLat !== undefined ? Number(body.pickupLat) : NaN;
  const pLng = body.pickupLng !== undefined ? Number(body.pickupLng) : NaN;
  const dLat = body.destLat !== undefined ? Number(body.destLat) : NaN;
  const dLng = body.destLng !== undefined ? Number(body.destLng) : NaN;

  let km: number;
  if (Number.isFinite(rawKm) && rawKm > 0) {
    km = round2(rawKm);
  } else if ([pLat, pLng, dLat, dLng].every((v) => Number.isFinite(v))) {
    km = haversineKm(pLat, pLng, dLat, dLng);
  } else {
    throw new ApiError(400, 'Please provide km or valid pickup/destination coordinates.');
  }

  const rawMin =
    body.durationMinutes !== undefined && body.durationMinutes !== null
      ? Number(body.durationMinutes)
      : NaN;
  // Average urban speed in Brussels ~ 25 km/h
  const durationMinutes =
    Number.isFinite(rawMin) && rawMin > 0 ? Math.round(rawMin) : Math.max(4, Math.round((km / 25) * 60));

  return { km, durationMinutes };
}

function calculateCategoryFare(
  cat: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    image: string | null;
    minSeats: number;
    maxSeats: number;
    baseFare: unknown;
    perKm: unknown;
    perMin: unknown;
    minFare: unknown;
    commissionPercent: number;
    sortOrder: number;
  },
  km: number,
  durationMinutes: number
) {
  const baseFare = round2(Number(cat.baseFare));
  const perKm = round2(Number(cat.perKm));
  const perMin = round2(Number(cat.perMin));
  const minFare = round2(Number(cat.minFare));
  const distanceFare = round2(km * perKm);
  const timeFare = round2(durationMinutes * perMin);
  const subtotal = round2(baseFare + distanceFare + timeFare);
  const minFareApplied = subtotal < minFare;
  const estimatedFare = minFareApplied ? minFare : subtotal;
  const commissionPercent = round2(Number(cat.commissionPercent ?? 0));
  const platformFee = round2(estimatedFare * (commissionPercent / 100));
  const driverEarning = round2(estimatedFare - platformFee);

  return {
    categoryId: cat.id,
    name: cat.name,
    slug: cat.slug,
    description: cat.description,
    image: cat.image,
    minSeats: cat.minSeats,
    maxSeats: cat.maxSeats,
    km,
    durationMinutes,
    baseFare,
    perKm,
    perMin,
    minFare,
    minFareApplied,
    distanceFare,
    timeFare,
    subtotal,
    estimatedFare,
    commissionPercent,
    platformFee,
    driverEarning,
    currency: 'EUR',
    etaMinutes: Math.max(2, cat.sortOrder + 1),
  };
}

export const bookingController = {
  estimate: asyncHandler(async (req: Request, res: Response) => {
    const { km, durationMinutes } = resolveDistanceAndDuration(req.body ?? {});

    const activeCategories = await prisma.vehicleCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    if (activeCategories.length === 0) {
      throw new ApiError(404, 'No active vehicle categories configured.');
    }

    const estimates = activeCategories.map((cat) => calculateCategoryFare(cat, km, durationMinutes));
    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Fare estimates calculated successfully',
      data: {
        km,
        durationMinutes,
        currency: 'EUR',
        categories: estimates,
      },
    });
  }),

  nearbyDrivers: asyncHandler(async (req: Request, res: Response) => {
    const qLat = req.query.lat !== undefined ? Number(req.query.lat) : NaN;
    const qLng = req.query.lng !== undefined ? Number(req.query.lng) : NaN;
    const radiusKm = req.query.radiusKm !== undefined ? Math.max(0.5, Number(req.query.radiusKm) || 10) : 10;
    const hasCoords = Number.isFinite(qLat) && Number.isFinite(qLng);

    const mem = locationStore.getAll();
    let list: { driverId: string; lat: number; lng: number; heading?: number; updatedAt: number }[];

    if (mem.length > 0) {
      list = mem;
    } else {
      // Fallback to PostgreSQL if server restarted (empty in-memory store)
      const drivers = await prisma.driver.findMany({
        where: {
          isOnline: true,
          currentLat: { not: null },
          currentLng: { not: null },
        },
        select: {
          id: true,
          currentLat: true,
          currentLng: true,
          heading: true,
          lastLocationAt: true,
        },
      });
      list = drivers.map((d) => ({
        driverId: d.id,
        lat: d.currentLat!,
        lng: d.currentLng!,
        heading: d.heading ?? undefined,
        updatedAt: d.lastLocationAt ? d.lastLocationAt.getTime() : Date.now(),
      }));
    }

    if (!hasCoords) {
      res.status(200).json({ success: true, statusCode: 200, data: list });
      return;
    }

    const nearby = list
      .map((d) => {
        const R = 6371;
        const toRad = (deg: number) => (deg * Math.PI) / 180;
        const dLat = toRad(d.lat - qLat);
        const dLng = toRad(d.lng - qLng);
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos(toRad(qLat)) * Math.cos(toRad(d.lat)) * Math.sin(dLng / 2) ** 2;
        const distanceKm = round2(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
        return { ...d, distanceKm };
      })
      .filter((d) => d.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    res.status(200).json({
      success: true,
      statusCode: 200,
      data: nearby,
    });
  }),

  requestRide: asyncHandler(async (req: Request, res: Response) => {
    const customerId = req.user!.customerId;
    if (!customerId) throw new ApiError(403, 'Customer account required.');

    const pickup = String(req.body?.pickup ?? '').trim();
    const destination = String(req.body?.destination ?? '').trim();
    const categoryId = String(req.body?.categoryId ?? '').trim();

    if (!pickup || !destination) {
      throw new ApiError(400, 'Pickup and destination are required.');
    }
    if (!categoryId) {
      throw new ApiError(400, 'Please select a vehicle category (categoryId is required).');
    }

    // Prevent multiple simultaneous active rides
    const existingActive = await prisma.trip.findFirst({
      where: {
        customerId,
        status: { in: ['REQUESTED', 'ACCEPTED', 'ARRIVED', 'IN_PROGRESS'] },
      },
      select: { id: true, code: true, status: true },
    });
    if (existingActive) {
      throw new ApiError(
        409,
        `You already have an active ride (${existingActive.code} - ${existingActive.status}). Please complete or cancel it first.`
      );
    }

    const cat = await prisma.vehicleCategory.findFirst({
      where: { id: categoryId, isActive: true },
    });
    if (!cat) {
      throw new ApiError(404, 'Selected vehicle category not found or inactive.');
    }

    const { km, durationMinutes } = resolveDistanceAndDuration(req.body ?? {});
    const fare = calculateCategoryFare(cat, km, durationMinutes);

    const toNum = (v: unknown): number | null => {
      if (v === undefined || v === null || v === '') return null;
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    };

    const allowedPayments = ['card', 'cash', 'wallet'];
    const rawPay = String(req.body?.paymentMethod ?? 'card').toLowerCase().trim();
    const paymentMethod = allowedPayments.includes(rawPay) ? rawPay : 'card';

    const suffix = `${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;
    const code = `TR-${suffix}`;

    const trip = await prisma.trip.create({
      data: {
        code,
        customerId,
        categoryId: cat.id,
        pickup,
        destination,
        pickupLat: toNum(req.body?.pickupLat),
        pickupLng: toNum(req.body?.pickupLng),
        destLat: toNum(req.body?.destLat),
        destLng: toNum(req.body?.destLng),
        km,
        durationMinutes,
        amount: fare.estimatedFare,
        platformFee: fare.platformFee,
        driverEarning: fare.driverEarning,
        paymentMethod,
        notes: req.body?.notes ? String(req.body.notes).trim() : null,
        status: 'REQUESTED',
      },
      include: {
        category: {
          select: { id: true, name: true, slug: true, description: true, image: true, minSeats: true, maxSeats: true },
        },
      },
    });

    const dispatch = await dispatchService.startDispatch({
      id: trip.id,
      code: trip.code,
      pickupLat: trip.pickupLat,
      pickupLng: trip.pickupLng,
      categoryId: trip.categoryId,
      customerId: trip.customerId,
    });

    res.status(201).json({
      success: true,
      statusCode: 201,
      message: dispatch.started
        ? 'Ride requested successfully'
        : 'No online drivers available right now. Please try again.',
      data: {
        ...trip,
        status: dispatch.started ? trip.status : 'CANCELLED',
        cancelReason: dispatch.started ? trip.cancelReason : 'No online drivers available',
        dispatch,
      },
    });
  }),

  activeRide: asyncHandler(async (req: Request, res: Response) => {
    const trip = await prisma.trip.findFirst({
      where: {
        customerId: req.user!.customerId!,
        status: { in: ['REQUESTED', 'ACCEPTED', 'ARRIVED', 'IN_PROGRESS'] },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        category: {
          select: { id: true, name: true, slug: true, image: true, minSeats: true, maxSeats: true },
        },
        driver: { include: { user: { select: { name: true, phone: true, avatar: true } } } },
        vehicle: true,
      },
    });
    res.status(200).json({ success: true, statusCode: 200, data: trip });
  }),

  cancelRide: asyncHandler(async (req: Request, res: Response) => {
    const trip = await prisma.trip.findFirst({
      where: { id: String(req.params.tripId), customerId: req.user!.customerId! },
    });
    if (!trip) throw new ApiError(404, 'Trip not found.');
    if (trip.status === 'COMPLETED') {
      throw new ApiError(409, 'Completed ride cannot be cancelled.');
    }
    if (trip.status === 'CANCELLED') {
      throw new ApiError(409, 'Ride is already cancelled.');
    }
    dispatchService.stopDispatch(trip.id);
    const updated = await prisma.trip.update({
      where: { id: trip.id },
      data: { status: 'CANCELLED', cancelReason: req.body?.reason ?? 'Cancelled by customer' },
    });
    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Ride cancelled successfully',
      data: updated,
    });
  }),
};
