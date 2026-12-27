import { databaseEnabled } from '@/config/features';
import { apiError, apiOk } from '@/lib/api-error';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';

// Used by the Dockerfile's HEALTHCHECK and by orchestrators (Compose, k8s,
// load balancers) to decide whether this instance should receive traffic.
// Checks the DB, not just "is the Node process alive" — a container can be
// "up" while unable to serve any real request if Postgres is unreachable.
export async function GET() {
  if (!databaseEnabled()) {
    return apiOk({ status: 'ok', database: 'disabled' });
  }
  try {
    await prisma.$queryRaw`SELECT 1`;
    return apiOk({ status: 'ok' });
  } catch (error) {
    logger.error({ err: error }, 'Health check failed');
    return apiError('Service unavailable', 503, { status: 'error' });
  }
}
