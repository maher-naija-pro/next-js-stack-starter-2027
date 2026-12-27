import http from 'node:http';

import { requestContext } from '@/lib/request-id';

const shared = globalThis as typeof globalThis & { requestsTraced?: boolean };

/**
 * Runs every incoming HTTP request in its own context, so that all of its logs share one id.
 * Next.js has no hook around a whole request: like OpenTelemetry, this wraps Node's HTTP server.
 */
export function traceRequests() {
  if (shared.requestsTraced) return;
  shared.requestsTraced = true;
  const emit = http.Server.prototype.emit;
  http.Server.prototype.emit = function (this: http.Server, event: string, ...args: unknown[]) {
    const run = () => Reflect.apply(emit, this, [event, ...args]) as boolean;
    // Always a new id: one sent by the client is not trusted.
    return event === 'request' ? requestContext.run(crypto.randomUUID(), run) : run();
  } as typeof emit;
}
