import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import { server } from '@/mocks/server';

// Unit tests run without a database.
vi.mock('@/lib/error-log', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/error-log')>()),
  captureError: vi.fn(async () => undefined),
}));

beforeAll(() => server.listen({ onUnhandledFrame: 'warn' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
