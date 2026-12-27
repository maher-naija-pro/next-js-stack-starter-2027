import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/prisma', () => ({ prisma: {} }));
vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));

import { getVisitorHash, isBot } from '@/lib/analytics';
import { getErrorFingerprint } from '@/lib/error-log';
import { isInRollout } from '@/lib/flags';
import { MAX_IMPORT_ROWS, parseItemsCsv, toItemsCsv } from '@/lib/item-csv';
import { mergeRankings } from '@/lib/search';
import { loadTableParams } from '@/lib/table-params';
import { getSafeRedirect } from '@/lib/utils';
import { canManageWorkspace, type Workspace, workspaceWhere } from '@/lib/workspace';

describe('CSV', () => {
  it('imports valid rows and counts the others', () => {
    const result = parseItemsCsv('Title , status\nWrite docs,done\nx,TODO\nShip it,\nBad,NOPE\n');
    expect(result).toEqual({
      ok: true,
      rows: [
        { title: 'Write docs', status: 'DONE' },
        { title: 'Ship it', status: undefined },
      ],
      invalid: 2,
    });
  });

  it('refuses files without a title column or with too many rows', () => {
    expect(parseItemsCsv('name\nfoo')).toEqual({ ok: false, reason: 'unreadable' });
    const rows = Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, i) => `Item ${i}`);
    expect(parseItemsCsv(['title', ...rows].join('\n'))).toEqual({ ok: false, reason: 'tooLarge' });
  });

  it('neutralizes spreadsheet formulas on export', () => {
    const csv = toItemsCsv([
      {
        title: '=HYPERLINK("http://evil")',
        description: null,
        status: 'TODO',
        createdAt: new Date(0),
      },
    ]);
    expect(csv).toContain(`"'=HYPERLINK`);
  });
});

describe('feature flag rollout', () => {
  const users = Array.from({ length: 1000 }, (_, i) => `user-${i}`);
  const selected = (percent: number) => users.filter((id) => isInRollout('flag', id, percent));

  it('selects about the requested share of users', () => {
    expect(selected(0)).toHaveLength(0);
    expect(selected(100)).toHaveLength(1000);
    expect(selected(30).length).toBeGreaterThan(240);
    expect(selected(30).length).toBeLessThan(360);
  });

  it('only adds users when the share grows', () => {
    const wider = new Set(selected(50));
    expect(selected(20).every((id) => wider.has(id))).toBe(true);
  });

  it('leaves anonymous visitors out of partial rollouts', () => {
    expect(isInRollout('flag', undefined, 99)).toBe(false);
  });
});

describe('analytics', () => {
  it('changes the visitor id every day', () => {
    const hash = (day: string) => getVisitorHash('203.0.113.1', 'Firefox', new Date(day));
    expect(hash('2026-12-27T01:00:00Z')).toBe(hash('2026-12-27T23:00:00Z'));
    expect(hash('2026-12-27')).not.toBe(hash('2026-12-28'));
  });

  it('ignores bots', () => {
    expect(isBot('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true);
    expect(isBot(null)).toBe(true);
    expect(isBot('Mozilla/5.0 (Macintosh) Firefox/150.0')).toBe(false);
  });
});

describe('error grouping', () => {
  const stack = 'Error: x\n    at save (/app/items.ts:10:5)';

  it('ignores ids and numbers in messages', () => {
    const fingerprint = (message: string) => getErrorFingerprint('route', 'Error', message, stack);
    expect(fingerprint('Item 0198c1f2-aaaa-7bbb-8ccc-ddddeeeeffff failed after 3 tries')).toBe(
      fingerprint('Item 0198c1f2-1111-7222-8333-444455556666 failed after 12 tries'),
    );
    expect(fingerprint('Timeout')).not.toBe(fingerprint('Refused'));
  });
});

describe('search ranking', () => {
  it('puts results found by both searches first, without duplicates', () => {
    const [a, b, c] = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(mergeRankings([a, b], [c, b]).map((item) => item.id)).toEqual(['b', 'a', 'c']);
  });
});

describe('table parameters', () => {
  it('keeps only allowed sort columns, filters and pages', async () => {
    const params = await loadTableParams(
      new URLSearchParams('sort=password&filter=nope&page=-3&order=asc&q=%20hi%20'),
      { sorts: ['createdAt', 'name'], filters: ['open'] },
    );
    expect(params).toEqual({ q: 'hi', page: 1, sort: 'createdAt', order: 'asc', filter: null });
  });
});

describe('redirects', () => {
  it('stays on this site', () => {
    expect(getSafeRedirect('/settings?tab=1')).toBe('/settings?tab=1');
    for (const url of [
      '//evil.com',
      '/\\evil.com',
      'https://evil.com',
      'javascript:x',
      undefined,
    ]) {
      expect(getSafeRedirect(url)).toBe('/dashboard');
    }
  });
});

describe('workspaces', () => {
  const organization = (role: string): Workspace => ({
    type: 'organization',
    userId: 'u1',
    organizationId: 'o1',
    organizationName: 'Acme',
    role,
  });

  it('never mixes personal and organization records', () => {
    expect(workspaceWhere({ type: 'personal', userId: 'u1' })).toEqual({
      userId: 'u1',
      organizationId: null,
    });
    expect(workspaceWhere(organization('member'))).toEqual({ organizationId: 'o1' });
  });

  it('reserves management to owners and admins', () => {
    expect(canManageWorkspace(organization('member'))).toBe(false);
    expect(canManageWorkspace(organization('admin'))).toBe(true);
    expect(canManageWorkspace(organization('member,owner'))).toBe(true);
  });
});
