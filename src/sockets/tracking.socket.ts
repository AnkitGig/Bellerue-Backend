import type { Server, Socket } from 'socket.io';
import { prisma } from '../config/prisma';
import { locationStore } from '../config/redis';

export function registerTrackingSockets(io: Server, socket: Socket) {
  socket.on('driver:location', (payload: { lat: number; lng: number; heading?: number; tripId?: string }) => {
    const driverId = socket.data.user?.driverId as string | undefined;
    if (!driverId) return;

    const lat = Number(payload?.lat);
    const lng = Number(payload?.lng);
    const heading = payload?.heading !== undefined ? Number(payload.heading) : undefined;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    const now = new Date();
    const loc = {
      driverId,
      lat,
      lng,
      heading: Number.isFinite(heading) ? heading : undefined,
      updatedAt: now.getTime(),
    };

    // Fast in-memory store + PostgreSQL persistence so location survives restarts
    locationStore.set(loc);
    prisma.driver
      .update({
        where: { id: driverId },
        data: {
          currentLat: lat,
          currentLng: lng,
          heading: Number.isFinite(heading) ? heading : null,
          lastLocationAt: now,
        },
      })
      .catch(() => {
        // Non-blocking DB sync
      });

    io.to('role:SUPER_ADMIN').emit('driver:location:update', loc);
    if (payload.tripId) {
      io.to(`trip:${payload.tripId}`).emit('driver:location:update', loc);
    }
  });
}
