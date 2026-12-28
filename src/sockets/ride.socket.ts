import type { Server, Socket } from 'socket.io';

export function registerRideSockets(_io: Server, socket: Socket) {
  socket.on('trip:join', (tripId: string) => {
    socket.join(`trip:${tripId}`);
  });

  socket.on('trip:leave', (tripId: string) => {
    socket.leave(`trip:${tripId}`);
  });
}
