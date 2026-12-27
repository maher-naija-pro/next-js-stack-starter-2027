import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import { encodeConsent, readConsent } from '@/lib/consent';
import { folderSchema, imageEditSchema } from '@/lib/file-media';
import { maintenanceResponse } from '@/lib/maintenance';
import { can, requirePermission } from '@/lib/permissions';
import type { Workspace } from '@/lib/workspace';

const { state, session } = vi.hoisted(() => ({ state: vi.fn(), session: vi.fn() }));
vi.mock('@/lib/prisma', () => ({ prisma: { maintenance: { findUnique: state } } }));
vi.mock('@/lib/auth', () => ({ auth: { api: { getSession: session } } }));

describe('maintenance', () => {
  const active = { until: new Date(Date.now() + 60000), message: 'Pause <1h>' };
  it('keeps probes reachable and expires automatically', async () => {
    expect(
      await maintenanceResponse(new NextRequest('https://example.org/api/health/live')),
    ).toBeNull();
    expect(state).not.toHaveBeenCalled();
    state.mockResolvedValueOnce({ ...active, until: new Date(0) });
    expect(await maintenanceResponse(new NextRequest('https://example.org/'))).toBeNull();
  });
  it('is translated for the visitor', async () => {
    state.mockResolvedValueOnce(active);
    const headers = { cookie: 'app-locale=fr' };
    const response = await maintenanceResponse(
      new NextRequest('https://example.org/', { headers }),
    );
    const html = await response?.text();
    expect(html).toContain('<html lang="fr">');
    expect(html).toContain('Maintenance en cours');
  });
  it('serves a private 503 until a verified administrator is present', async () => {
    state.mockResolvedValue(active);
    const request = new NextRequest('https://example.org/', {
      headers: { cookie: 'better-auth.session_token=example' },
    });
    session
      .mockResolvedValueOnce({ user: { role: 'user' } })
      .mockResolvedValueOnce({ user: { role: 'admin' } });
    const response = await maintenanceResponse(request);
    expect(response?.status).toBe(503);
    const html = await response?.text();
    expect(html).toContain('Pause &lt;1h&gt;');
    expect(html).toContain('<html lang="en">');
    expect(await maintenanceResponse(request)).toBeNull();
  });
});

it('enforces tenant grants including explicitly empty roles', () => {
  const workspace: Workspace = {
    type: 'organization',
    role: 'member',
    organizationId: 'org',
    organizationName: 'Demo',
    userId: 'user',
    permissions: ['items:read'],
  };
  expect(can(workspace, 'items:read')).toBe(true);
  expect(() => requirePermission(workspace, 'items:export')).toThrow('Forbidden');
  expect(can({ ...workspace, permissions: [] }, 'items:read')).toBe(false);
  expect(can({ ...workspace, role: 'owner' }, 'files:delete')).toBe(true);
  // Without a custom role, members collaborate but do not manage billing.
  const member = { ...workspace, permissions: undefined };
  expect(can(member, 'billing:read')).toBe(true);
  expect(can(member, 'billing:manage')).toBe(false);
  expect(can({ ...workspace, permissions: ['billing:manage'] }, 'billing:manage')).toBe(true);
});

it('rejects stale, malformed and ambiguous choices', () => {
  expect(readConsent(null)).toBeNull();
  expect(readConsent('app-consent=v0.11')).toBeNull();
  expect(readConsent('app-consent=v1.01; app-consent=v1.11')).toBeNull();
  const consent = { analytics: false, marketing: true };
  expect(readConsent(`lang=en; app-consent=${encodeConsent(consent)}`)).toEqual(consent);
});

it('validates logical folders and preserves a nonempty image', () => {
  expect(folderSchema.safeParse('../').success).toBe(false);
  expect(folderSchema.parse('  Photos ')).toBe('Photos');
  const edit = {
    id: crypto.randomUUID(),
    quality: 70,
    crop: { top: 0, left: 20, right: 80, bottom: 0 },
  };
  expect(imageEditSchema.safeParse(edit).success).toBe(false);
  expect(imageEditSchema.safeParse({ ...edit, crop: { ...edit.crop, right: 10 } }).success).toBe(
    true,
  );
});
