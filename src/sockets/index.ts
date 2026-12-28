import type { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { env } from '../config/env';
import { verifyAccessToken } from '../utils/jwt';
import { registerRideSockets } from './ride.socket';
import { registerTrackingSockets } from './tracking.socket';

let io: Server | null = null;

export function initSockets(httpServer: HttpServer) {
  io = new Server(httpServer, {
    cors: { origin: env.CLIENT_URL, credentials: true },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return next(new Error('Unauthorized'));
    try {
      socket.data.user = verifyAccessToken(token);
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as { id: string; role: string; operatorId?: string | null };
    socket.join(`user:${user.id}`);
    socket.join(`role:${user.role}`);
    if (user.operatorId) socket.join(`operator:${user.operatorId}`);

    registerTrackingSockets(io!, socket);
    registerRideSockets(io!, socket);
  });

  return io;
}

export function getIO() {
  return io;
}
