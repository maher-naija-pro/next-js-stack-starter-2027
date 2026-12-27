import { AsyncLocalStorage } from 'node:async_hooks';
import { headers } from 'next/headers';

export const jobContext = new AsyncLocalStorage<string>();

export async function requestId() {
  const current = jobContext.getStore();
  if (current) return current;
  try {
    return (await headers()).get('x-request-id') ?? crypto.randomUUID();
  } catch {
    // CLI tasks and scheduled work have no Next request context.
    return crypto.randomUUID();
  }
}
