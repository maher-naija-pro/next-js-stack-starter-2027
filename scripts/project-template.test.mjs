// @vitest-environment node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { expect, it, vi } from 'vitest';
import { isRouteEnabled, moduleRoutes, modules } from '../src/config/modules.ts';
import { proxy } from '../src/proxy.ts';
import { presets, projectFiles, root, selectModules } from './project-template.mjs';

vi.mock('@/lib/maintenance', () => ({ maintenanceResponse: async () => null }));

it('returns 404 before authentication redirects for disabled routes', async () => {
  const previous = modules.files;
  try {
    modules.files = false;
    for (const pathname of ['/files', '/api/files/1']) {
      const response = await proxy(new NextRequest(`https://example.org${pathname}`));
      expect(response.status).toBe(404);
      expect(response.headers.get('location')).toBeNull();
    }
  } finally {
    modules.files = previous;
  }
});

function render(preset, list) {
  const flags = selectModules(preset, list);
  const files = new Map(
    projectFiles({
      modules: flags,
      name: "Taylor's App",
      slug: 'taylors-app',
      url: 'https://example.org',
      github: 'https://github.com/example/app',
    }),
  );
  return { files, flags, pkg: JSON.parse(files.get('package.json')) };
}

it('guards complete route segments, including nested pages and handlers', () => {
  for (const [key, routes] of Object.entries(moduleRoutes)) {
    const previous = modules[key];
    try {
      modules[key] = false;
      for (const base of routes) {
        expect(isRouteEnabled(base)).toBe(false);
        expect(isRouteEnabled(`${base}/nested`)).toBe(false);
        expect(isRouteEnabled(`${base}-unrelated`)).toBe(true);
      }
    } finally {
      modules[key] = previous;
    }
  }
  expect(isRouteEnabled('/api/v1/items')).toBe(true);
});

it.each([...Object.keys(presets), 'all', 'examples'])(
  'renders %s without removing imported modules',
  (preset) => {
    const { files, flags, pkg } = Object.hasOwn(presets, preset)
      ? render(preset)
      : render('custom', preset);
    for (const [key, enabled] of Object.entries(flags)) {
      expect(files.get('src/config/modules.ts')).toContain(`${key}: ${enabled},`);
    }
    const unresolved = [];
    for (const [file, text] of files) {
      if (!/\.tsx?$/.test(file)) continue;
      if (!flags.billing && /\benv\.STRIPE_/.test(text)) unresolved.push([file, 'Stripe env']);
      for (const [, specifier] of text.matchAll(/(?:from |import\()['"](@\/[^'"]+)['"]/g)) {
        if (specifier.startsWith('@/generated/')) continue;
        const base = specifier.replace('@/', 'src/');
        const candidates = ['.ts', '.tsx', '/index.ts', '/index.tsx'].map((ext) => base + ext);
        if (
          !candidates.some((name) => files.has(name)) &&
          candidates.some((name) => fs.existsSync(path.join(root, name)))
        ) {
          unresolved.push([file, specifier]);
        }
      }
    }
    expect(unresolved).toEqual([]);
    expect(files.has('src/app/(app)/billing/page.tsx')).toBe(flags.billing);
    expect(files.has('src/app/api/webhooks/stripe/route.ts')).toBe(flags.billing);
    expect(files.has('src/app/api/support/attachments/[id]/route.ts')).toBe(flags.support);
    expect(files.has('src/components/app-shell/workspace-switcher.tsx')).toBe(flags.organization);
    expect(files.get('src/app/(app)/layout.tsx').includes('WorkspaceSwitcher')).toBe(
      flags.organization,
    );
    expect(files.get('src/app/layout.tsx').includes('PageViewTracker')).toBe(flags.analytics);
    expect(files.get('src/app/api/og/route.ts').includes('blogSource')).toBe(flags.blog);
    expect(files.get('src/lib/api-v1-schemas.ts').includes('getOpenApiDocument')).toBe(
      flags.apiDocs,
    );
    expect(files.get('src/lib/api-v1-schemas.ts')).toContain('export function serializeItem');
    expect(files.get('src/config/site.ts')).toContain("Taylor's App");
    expect(files.get('src/lib/env.ts')).toContain("Taylor's App");
    expect(files.has('src/components/files/files-manager.tsx')).toBe(flags.files);
    expect(files.has('src/app/api/files/[id]/route.ts')).toBe(flags.files);
    expect(files.has('src/app/(marketing)/blog/page.tsx')).toBe(flags.blog);
    expect(files.has('src/app/docs/layout.tsx')).toBe(flags.docs);
    expect(files.has('src/app/api/example/route.ts')).toBe(flags.examples);
    expect(files.has('src/app/api/v1/items/route.ts')).toBe(true);
    expect(files.has('src/lib/files.ts')).toBe(true);
    expect(files.get('.env.example').includes('STRIPE_')).toBe(flags.billing);
    expect(files.get('src/lib/env.ts').includes('STRIPE_')).toBe(flags.billing);
    expect(files.get('next.config.ts').includes('createMDX')).toBe(flags.blog || flags.docs);
    expect(files.get('src/lib/source.ts')?.includes('defineDocs(') ?? false).toBe(flags.docs);
    expect(files.get('src/lib/source.ts')?.includes('defineCollections(') ?? false).toBe(
      flags.blog,
    );
    expect(pkg.name).toBe('taylors-app');
    expect(Boolean(pkg.dependencies.stripe)).toBe(flags.billing);
    expect(Boolean(pkg.dependencies['fumadocs-core'])).toBe(flags.blog || flags.docs);
    expect(Boolean(pkg.dependencies['zod-openapi'])).toBe(flags.apiDocs);
    expect(Boolean(pkg.dependencies.zustand)).toBe(flags.examples);
    expect(pkg.dependencies.sharp).toBeTruthy();
    expect(pkg.dependencies['@tanstack/react-query']).toBeTruthy();
    expect(
      [...files.keys()].filter((key) =>
        /^(\.env(?!\.example)|src\/generated|node_modules|\.git\/)/.test(key),
      ),
    ).toEqual([]);
  },
);

it('rejects unknown choices, existing targets and paths in the starter', () => {
  expect(() => selectModules('constructor')).toThrow(/preset/);
  expect(() => selectModules('custom', 'files,typo')).toThrow(/module/);
  expect(selectModules('saas', 'blog')).toMatchObject({ blog: true, billing: false });
  for (const dir of [root, path.dirname(root), path.join(root, 'nested')]) {
    const result = spawnSync(
      process.execPath,
      ['scripts/init-project.mjs', '--name', 'test', '--dir', dir, '--dry-run'],
      { cwd: root, encoding: 'utf8' },
    );
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/outside the starter|already exists/);
  }
});
