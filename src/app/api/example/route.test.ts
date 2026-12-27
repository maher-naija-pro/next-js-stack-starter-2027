import { describe, expect, it } from 'vitest';

import { GET } from '@/app/api/example/route';

describe('GET /api/example', () => {
  it('returns 200 with the expected JSON payload and rate-limit header', async () => {
    const req = new Request('http://localhost:5002/api/example', {
      headers: { 'x-forwarded-for': '198.51.100.42' },
    });

    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('X-RateLimit-Remaining')).toBeTruthy();
    expect(await res.json()).toEqual({ message: 'Hello from the API route' });
  });
});
