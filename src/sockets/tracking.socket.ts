import type { Server, Socket } from 'socket.io';
import { locationStore } from '../config/redis';

export function registerTrackingSockets(io: Server, socket: Socket) {
  socket.on('driver:location', (payload: { lat: number; lng: number; heading?: number; tripId?: string }) => {
    const driverId = socket.data.user?.driverId as string | undefined;
    if (!driverId) return;

    const loc = {
      driverId,
      lat: payload.lat,
      lng: payload.lng,
      heading: payload.heading,
      updatedAt: Date.now(),
    };
    // Stored in-memory for now (swap to Redis later)
    locationStore.set(loc);

    io.to('role:SUPER_ADMIN').emit('driver:location:update', loc);
    if (payload.tripId) {
      io.to(`trip:${payload.tripId}`).emit('driver:location:update', loc);
    }
  });
}
