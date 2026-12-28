import http from 'http';
import { app } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { initSockets } from './sockets';

async function bootstrap() {
  const server = http.createServer(app);
  initSockets(server);

  await prisma.$connect();
  console.log('PostgreSQL connected via Prisma');

  server.listen(env.PORT, () => {
    console.log(`Bellerue backend running on http://localhost:${env.PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
