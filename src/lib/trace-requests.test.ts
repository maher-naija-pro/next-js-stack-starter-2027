// @vitest-environment node
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, it } from 'vitest';

import { requestContext } from '@/lib/request-id';
import { traceRequests } from '@/lib/trace-requests';

it('gives each request its own id, kept across asynchronous work', async () => {
  traceRequests();
  const server = http.createServer(async (_request, response) => {
    const before = requestContext.getStore();
    await new Promise((resolve) => setTimeout(resolve, 5));
    response.end(JSON.stringify([before, requestContext.getStore()]));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const headers = { 'x-request-id': 'forged' };
    const results: string[][] = await Promise.all(
      [1, 2, 3].map(async () => (await fetch(url, { headers })).json()),
    );
    for (const [before, after] of results) {
      expect(before).toMatch(/^[0-9a-f-]{36}$/);
      expect(after).toBe(before);
    }
    expect(new Set(results.map(([id]) => id)).size).toBe(3);
    expect(requestContext.getStore()).toBeUndefined();
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
