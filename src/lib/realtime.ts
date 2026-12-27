import { EventEmitter } from 'node:events';
import { Client } from 'pg';

import { env } from '@/lib/env';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';

const CHANNEL = 'app_events';

export type RealtimeEvent = { userId: string; type: 'notification' };

type Hub = { emitter: EventEmitter; connected: boolean };

const globalForRealtime = globalThis as unknown as { realtimeHub?: Hub };

async function listen(hub: Hub) {
  const client = new Client({ connectionString: env.DATABASE_URL, keepAlive: true });
  let closed = false;
  const reconnect = (error?: Error) => {
    if (closed) return;
    closed = true;
    hub.connected = false;
    if (error) logger.warn({ err: error }, 'Realtime connection lost, reconnecting');
    client.end().catch(() => undefined);
    setTimeout(() => void listen(hub), 2000).unref();
  };

  client.on('error', reconnect);
  client.on('end', () => reconnect());
  client.on('notification', ({ payload }) => {
    if (!payload) return;
    const event = JSON.parse(payload) as RealtimeEvent;
    hub.emitter.emit(event.userId, event);
  });

  try {
    await client.connect();
    await client.query(`LISTEN ${CHANNEL}`);
    hub.connected = true;
  } catch (error) {
    reconnect(error as Error);
  }
}

/** One LISTEN connection per server instance, fanned out in memory to the open SSE streams. */
function getHub(): Hub {
  if (!globalForRealtime.realtimeHub) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(0);
    globalForRealtime.realtimeHub = { emitter, connected: false };
    void listen(globalForRealtime.realtimeHub);
  }
  return globalForRealtime.realtimeHub;
}

export function subscribe(userId: string, listener: (event: RealtimeEvent) => void): () => void {
  const { emitter } = getHub();
  emitter.on(userId, listener);
  return () => emitter.off(userId, listener);
}

/** Reaches every server instance through Postgres NOTIFY. Payloads are limited to 8 kB. */
export async function publish(event: RealtimeEvent): Promise<void> {
  await prisma.$executeRaw`SELECT pg_notify(${CHANNEL}, ${JSON.stringify(event)})`;
}
