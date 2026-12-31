import { prisma } from '../../config/prisma';
import { locationStore } from '../../config/redis';
import { getIO } from '../../sockets';
import { notifyUser } from '../notifications/notification.service';

const REQUEST_TIMEOUT_SECONDS = 20;

interface DispatchCandidate {
  driverId: string;
  userId: string;
  name: string;
  distanceKm: number;
  priority: number;
}

interface ActiveDispatch {
  tripId: string;
  tripCode: string;
  customerUserId: string | null;
  candidates: DispatchCandidate[];
  currentIndex: number;
  timer: NodeJS.Timeout | null;
  roundStartedAt: number;
}

const activeDispatches = new Map<string, ActiveDispatch>();

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return round2(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function clearDispatchTimer(state: ActiveDispatch) {
  if (state.timer) {
    clearTimeout(state.timer);
    state.timer = null;
  }
}

async function getOrderedCandidates(
  pickupLat: number | null,
  pickupLng: number | null,
  categoryId: string | null
): Promise<DispatchCandidate[]> {
  const onlineDrivers = await prisma.driver.findMany({
    where: { isOnline: true },
    include: {
      user: { select: { id: true, name: true } },
      assignments: {
        where: { start: { lte: new Date() }, OR: [{ end: null }, { end: { gt: new Date() } }] },
        include: { vehicle: { select: { categoryId: true } } },
        take: 1,
      },
    },
  });

  if (onlineDrivers.length === 0) return [];

  // Prefer drivers whose active vehicle matches the requested category
  let pool = onlineDrivers;
  if (categoryId) {
    const matched = onlineDrivers.filter((d) => d.assignments[0]?.vehicle?.categoryId === categoryId);
    if (matched.length > 0) pool = matched;
  }

  const withDistance = pool.map((d) => {
    const memLoc = locationStore.get(d.id);
    const lat = memLoc?.lat ?? d.currentLat;
    const lng = memLoc?.lng ?? d.currentLng;

    const distanceKm =
      pickupLat !== null && pickupLng !== null && lat !== null && lng !== null
        ? haversineKm(pickupLat, pickupLng, lat, lng)
        : 9999;

    return {
      driverId: d.id,
      userId: d.user.id,
      name: d.user.name,
      distanceKm,
      priority: 0,
    };
  });

  withDistance.sort((a, b) => a.distanceKm - b.distanceKm);
  return withDistance.map((c, idx) => ({ ...c, priority: idx + 1 }));
}

async function sendRound(tripId: string) {
  const state = activeDispatches.get(tripId);
  if (!state) return;

  clearDispatchTimer(state);

  // Verify trip is still REQUESTED before dispatching next driver
  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    include: {
      category: { select: { id: true, name: true, image: true, minSeats: true, maxSeats: true } },
      customer: { include: { user: { select: { id: true, name: true, phone: true } } } },
    },
  });

  if (!trip || trip.status !== 'REQUESTED') {
    activeDispatches.delete(tripId);
    return;
  }

  const candidate = state.candidates[state.currentIndex];
  const io = getIO();

  // All drivers rejected or timed out
  if (!candidate) {
    activeDispatches.delete(tripId);
    await prisma.trip
      .update({
        where: { id: trip.id },
        data: { status: 'CANCELLED', cancelReason: 'No drivers available' },
      })
      .catch(() => {});
    if (state.customerUserId) {
      void notifyUser({
        userId: state.customerUserId,
        type: 'NO_DRIVER',
        title: 'No Driver Available',
        message: `No drivers were available for ride ${trip.code}. Please try again.`,
      });
    }
    if (io) {
      const payload = {
        tripId: trip.id,
        code: trip.code,
        status: 'CANCELLED',
        cancelReason: 'No drivers available',
        message: 'No drivers available right now. Please try again.',
      };
      if (state.customerUserId) {
        io.to(`user:${state.customerUserId}`).emit('ride:no_driver_available', payload);
      }
      io.to(`trip:${trip.id}`).emit('ride:no_driver_available', payload);
    }
    return;
  }

  state.roundStartedAt = Date.now();

  if (io) {
    io.to(`user:${candidate.userId}`).emit('ride:new_request', {
      tripId: trip.id,
      code: trip.code,
      round: state.currentIndex + 1,
      totalDrivers: state.candidates.length,
      distanceKm: candidate.distanceKm < 9999 ? candidate.distanceKm : null,
      timeoutSeconds: REQUEST_TIMEOUT_SECONDS,
      trip,
    });
  }

  // Schedule automatic move to next driver on timeout
  state.timer = setTimeout(() => {
    if (io) {
      io.to(`user:${candidate.userId}`).emit('ride:request_expired', {
        tripId: trip.id,
        code: trip.code,
        round: state.currentIndex + 1,
      });
    }
    state.currentIndex += 1;
    void sendRound(tripId);
  }, REQUEST_TIMEOUT_SECONDS * 1000);
}

export const dispatchService = {
  async startDispatch(trip: {
    id: string;
    code: string;
    pickupLat: number | null;
    pickupLng: number | null;
    categoryId: string | null;
    customerId: string | null;
  }) {
    // Stop any previous dispatch for this trip
    this.stopDispatch(trip.id);

    const customer = trip.customerId
      ? await prisma.customer.findUnique({ where: { id: trip.customerId }, select: { userId: true } })
      : null;

    const candidates = await getOrderedCandidates(trip.pickupLat, trip.pickupLng, trip.categoryId);

    if (candidates.length === 0) {
      await prisma.trip
        .update({
          where: { id: trip.id },
          data: { status: 'CANCELLED', cancelReason: 'No online drivers available' },
        })
        .catch(() => {});
      if (customer?.userId) {
        void notifyUser({
          userId: customer.userId,
          type: 'NO_DRIVER',
          title: 'No Driver Available',
          message: `No online drivers are available right now for ride ${trip.code}.`,
        });
      }
      const io = getIO();
      if (io && customer?.userId) {
        io.to(`user:${customer.userId}`).emit('ride:no_driver_available', {
          tripId: trip.id,
          code: trip.code,
          status: 'CANCELLED',
          cancelReason: 'No online drivers available',
          message: 'No online drivers available right now.',
        });
      }
      return { started: false, totalDrivers: 0, candidates: [] };
    }

    const state: ActiveDispatch = {
      tripId: trip.id,
      tripCode: trip.code,
      customerUserId: customer?.userId ?? null,
      candidates,
      currentIndex: 0,
      timer: null,
      roundStartedAt: Date.now(),
    };

    activeDispatches.set(trip.id, state);
    await sendRound(trip.id);

    return {
      started: true,
      totalDrivers: candidates.length,
      currentRound: 1,
      timeoutSeconds: REQUEST_TIMEOUT_SECONDS,
      candidates: candidates.map((c) => ({
        driverId: c.driverId,
        name: c.name,
        distanceKm: c.distanceKm < 9999 ? c.distanceKm : null,
        priority: c.priority,
      })),
    };
  },

  async rejectCurrentDriver(tripId: string, driverId: string) {
    const state = activeDispatches.get(tripId);
    if (!state) return { advanced: false, reason: 'No active dispatch for this trip.' };

    const current = state.candidates[state.currentIndex];
    if (!current || current.driverId !== driverId) {
      return { advanced: false, reason: 'This ride request is not assigned to you right now.' };
    }

    clearDispatchTimer(state);
    state.currentIndex += 1;
    await sendRound(tripId);

    const nextCandidate = state.candidates[state.currentIndex];
    return {
      advanced: true,
      nextRound: nextCandidate ? state.currentIndex + 1 : null,
      nextDriverId: nextCandidate?.driverId ?? null,
    };
  },

  stopDispatch(tripId: string) {
    const state = activeDispatches.get(tripId);
    if (!state) return;
    clearDispatchTimer(state);
    activeDispatches.delete(tripId);
  },

  getActiveOfferForDriver(driverId: string) {
    const offers: { tripId: string; round: number; distanceKm: number | null; remainingSeconds: number }[] = [];
    for (const state of activeDispatches.values()) {
      const current = state.candidates[state.currentIndex];
      if (current && current.driverId === driverId) {
        const elapsed = Math.floor((Date.now() - state.roundStartedAt) / 1000);
        offers.push({
          tripId: state.tripId,
          round: state.currentIndex + 1,
          distanceKm: current.distanceKm < 9999 ? current.distanceKm : null,
          remainingSeconds: Math.max(0, REQUEST_TIMEOUT_SECONDS - elapsed),
        });
      }
    }
    return offers;
  },

  isTripActivelyDispatched(tripId: string) {
    return activeDispatches.has(tripId);
  },

  getDispatchStatus(tripId: string) {
    const state = activeDispatches.get(tripId);
    if (!state) return null;
    const current = state.candidates[state.currentIndex] ?? null;
    return {
      tripId: state.tripId,
      code: state.tripCode,
      currentRound: current ? state.currentIndex + 1 : null,
      totalDrivers: state.candidates.length,
      currentDriver: current
        ? { driverId: current.driverId, name: current.name, distanceKm: current.distanceKm < 9999 ? current.distanceKm : null }
        : null,
      queue: state.candidates.map((c) => ({
        driverId: c.driverId,
        name: c.name,
        distanceKm: c.distanceKm < 9999 ? c.distanceKm : null,
        priority: c.priority,
      })),
    };
  },
};
