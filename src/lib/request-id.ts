import { AsyncLocalStorage } from 'node:async_hooks';
import { headers } from 'next/headers';

// Instrumentation, proxy and routes are compiled into different chunks: share a single instance.
const shared = globalThis as typeof globalThis & {
  requestContext?: AsyncLocalStorage<string>;
};
shared.requestContext ??= new AsyncLocalStorage<string>();

/** Id of the HTTP request or background job being processed. Added to every log line. */
export const requestContext = shared.requestContext;

export async function requestId() {
  const current = requestContext.getStore();
  if (current) return current;
  try {
    return (await headers()).get('x-request-id') ?? crypto.randomUUID();
  } catch {
    // CLI tasks and scheduled work have no Next request context.
    return crypto.randomUUID();
  }
}
