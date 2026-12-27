import fs from 'node:fs';
import path from 'node:path';
import { moduleRoutes, modules } from '../src/config/modules.ts';

export const root = fs.realpathSync(path.resolve(import.meta.dirname, '..'));
export const presets = {
  saas: ['files', 'billing', 'blog', 'docs', 'support', 'analytics', 'organization', 'apiDocs'],
  landing: ['analytics'],
  ecommerce: ['files', 'billing', 'support', 'analytics'],
  internal: ['files', 'organization', 'support'],
  blog: ['blog', 'analytics'],
  docs: ['docs', 'apiDocs'],
  'rest-api': ['apiDocs'],
  custom: [],
};

export function selectModules(preset, list) {
  if (!Object.hasOwn(presets, preset)) throw new Error(`Unknown preset: ${preset}`);
  const keys = Object.keys(modules);
  const selected =
    list === 'all'
      ? keys
      : list === 'none'
        ? []
        : (list?.split(',').map((s) => s.trim()) ?? presets[preset]);
  for (const key of selected) {
    if (!keys.includes(key)) throw new Error(`Unknown module: ${key}`);
  }
  return Object.fromEntries(keys.map((key) => [key, selected.includes(key)]));
}

// Only remove packages whose last consumer is also removed. In particular files.ts
// serves avatars, TanStack Query serves notifications, and dashboard charts use Recharts.
const packages = {
  billing: ['stripe'],
  apiDocs: ['@scalar/nextjs-api-reference', 'zod-openapi'],
  mdx: ['fumadocs-core', 'fumadocs-mdx', 'fumadocs-ui', '@types/mdx'],
  examples: ['zustand', '@xstate/store', 'xstate'],
};

const owned = {
  organization: ['src/components/app-shell/workspace-switcher.tsx'],
  billing: ['src/config/billing.ts', 'src/lib/billing.ts', 'src/lib/billing.test.ts'],
  support: ['src/lib/support.ts'],
  analytics: ['src/components/page-view-tracker.tsx', 'src/lib/analytics.ts'],
  blog: ['content/blog'],
  docs: ['content/docs'],
  mdx: ['src/components/mdx.tsx', 'src/lib/source.ts'],
  examples: [
    'src/components/auth-status.tsx',
    'src/components/counter.tsx',
    'src/components/counter.test.tsx',
    'src/components/example-query.tsx',
    'src/components/onboarding-wizard.tsx',
    'src/components/onboarding-wizard.test.tsx',
    'src/components/tab-filter.tsx',
    'src/stores/counter-store.ts',
    'src/stores/onboarding-store.ts',
    'src/mocks/handlers.ts',
  ],
};

const directories = new Set([
  'src',
  'prisma',
  'docker',
  'public',
  'content',
  'e2e',
  'scripts',
  '.github',
]);
const rootFiles = new Set([
  '.dockerignore',
  '.env.example',
  '.gitignore',
  'AGENTS.md',
  'Dockerfile',
  'LICENSE',
  'biome.json',
  'components.json',
  'docker-compose.prod.yml',
  'docker-compose.yml',
  'lefthook.yml',
  'next.config.ts',
  'package.json',
  'playwright.config.ts',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'postcss.config.mjs',
  'prisma.config.ts',
  'tsconfig.json',
  'vitest.config.ts',
  'vitest.setup.ts',
]);

function* templateFiles(dir = '') {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const file = dir ? `${dir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (!dir && !directories.has(file)) continue;
      if (
        file === 'src/generated' ||
        (entry.name.startsWith('.') && dir) ||
        entry.name === 'node_modules'
      )
        continue;
      yield* templateFiles(file);
    } else if (entry.isFile()) {
      if (
        !dir
          ? rootFiles.has(file)
          : !entry.name.startsWith('.') &&
            /\.(?:[cm]?[jt]sx?|css|sql|toml|prisma|json|mdx?|yml|yaml|sh|conf|svg|png|ico|woff2?|tpl|webmanifest)$|^Dockerfile$/.test(
              entry.name,
            )
      ) {
        yield file;
      }
    }
  }
}

const articles = { organizations: 'organization', files: 'files', billing: 'billing' };

function omit(file, flags) {
  const article = /^content\/docs\/features\/(\w+)\.mdx$/.exec(file)?.[1];
  if (Object.hasOwn(articles, article) && !flags[articles[article]]) return true;
  if (
    [
      'scripts/init-project.mjs',
      'scripts/project-template.mjs',
      'scripts/project-template.test.mjs',
    ].includes(file)
  )
    return true;
  if (file === 'e2e/content.spec.ts' && !flags.docs && !flags.billing && !flags.apiDocs)
    return true;
  const route = file.replace(/^src\/app\//, '/').replace(/\/\([^)]+\)\//g, '/');
  return Object.keys(flags).some((key) => {
    if (flags[key]) return false;
    const roots = [`src/components/${key}`, ...(owned[key] ?? []), ...(moduleRoutes[key] ?? [])];
    return roots.some((base) => route === base || route.startsWith(`${base}/`));
  });
}

const home = `import Link from 'next/link';

import { siteConfig } from '@/config/site';

export default function Home() {
  return (
    <main className="mx-auto flex flex-1 flex-col items-center justify-center gap-6 py-24">
      <h1 className="text-4xl font-bold">{siteConfig.name}</h1>
      <Link className="underline" href="/dashboard">
        Dashboard
      </Link>
    </main>
  );
}
`;

function contentSource(text, flags) {
  if (!flags.docs)
    return text.replace(/const docs =[\s\S]*?(?=const blog =)/, '').replace(', defineDocs', '');
  if (!flags.blog)
    return `${text
      .split('const blog =')[0]
      .trimEnd()
      .replace(/^import .*(?:pageSchema|from 'zod').*\n/gm, '')
      .replace('defineCollections, ', '')}\n`;
  return text;
}

function sitemap(flags) {
  const imports = [flags.docs && 'docsSource', flags.blog && 'getBlogPosts'].filter(Boolean);
  return `import type { MetadataRoute } from 'next';

import { siteConfig } from '@/config/site';
${imports.length ? `import { ${imports.join(', ')} } from '@/lib/source';\n` : ''}
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteConfig.url;
  return [
    { url: base },
    { url: \`\${base}/login\` },
    { url: \`\${base}/register\` },
    ...['terms', 'privacy', 'cookies', 'legal'].map((slug) => ({ url: \`\${base}/\${slug}\` })),
${flags.docs ? '    ...docsSource.getPages().map((page) => ({ url: base + page.url })),\n' : ''}${
  flags.blog
    ? `    { url: \`\${base}/blog\` },
    ...getBlogPosts().map((post) => ({ url: base + post.url, lastModified: post.data.date })),
`
    : ''
}  ];
}
`;
}

function transform(file, text, options, flags) {
  const { name, slug, url, github } = options;
  if (file === 'package.json') {
    const pkg = JSON.parse(text);
    pkg.name = slug;
    for (const [key, command] of Object.entries(pkg.scripts)) {
      if (command.includes('scripts/init-project.mjs')) delete pkg.scripts[key];
    }
    for (const [key, names] of Object.entries(packages)) {
      if (flags[key]) continue;
      for (const dep of names) {
        delete pkg.dependencies[dep];
        delete pkg.devDependencies[dep];
      }
    }
    return `${JSON.stringify(pkg, null, 2)}\n`;
  }
  if (file === 'src/config/modules.ts') {
    return text.replace(/^ {2}(\w+): (true|false),$/gm, (_, key) => `  ${key}: ${flags[key]},`);
  }
  if (file === 'src/config/site.ts') {
    const values = { name, fullName: name, author: name, url, github };
    text = text.replace(
      /^(\s*(name|fullName|author|url|github): (?:process\.env\.\w+ \?\? )?)'[^']*'/gm,
      (_, prefix, key) => prefix + JSON.stringify(values[key]),
    );
    if (!flags.examples)
      text = text.replace(/marketingNav: \[[\s\S]*?\] as const/, 'marketingNav: [] as const');
  }
  if (file === '.env.example') {
    text = text
      .replace(/^NEXT_PUBLIC_APP_NAME=.*$/m, () => `NEXT_PUBLIC_APP_NAME="${name}"`)
      .replace(/^BETTER_AUTH_URL=.*$/m, () => `BETTER_AUTH_URL="${url}"`)
      .replace(/^NEXT_PUBLIC_APP_URL=.*$/m, () => `NEXT_PUBLIC_APP_URL="${url}"`);
  }
  if (file === 'src/lib/env.ts') {
    text = text.replace(
      /(NEXT_PUBLIC_APP_(URL|NAME): .*?\.default\()'[^']*'/g,
      (_, prefix, key) => prefix + JSON.stringify(key === 'URL' ? url : name),
    );
  }
  if (!flags.billing) {
    if (file === 'src/lib/diagnostics.ts')
      text = text.replace(/measure\(\s*'Stripe',[\s\S]*?env\.STRIPE_SECRET_KEY\),?\s*\),/, '');
    if (
      [
        '.env.example',
        'src/lib/env.ts',
        'docker-compose.yml',
        'docker-compose.prod.yml',
        'content/docs/operations/configuration.mdx',
      ].includes(file)
    ) {
      text = text.replace(/^.*(?:STRIPE_|# Stripe \().*\n/gm, '');
    }
    if (['src/jobs/index.ts', 'src/lib/queue.ts', 'src/lib/account-deletion.ts'].includes(file)) {
      text = text.replace(/^.*(?:@\/lib\/billing|cancelSubscriptions|stripe\.sync).*\n/gm, '');
    }
  }
  if (file === 'src/lib/source.ts') return contentSource(text, flags);
  if (file === 'content/docs/features/meta.json') {
    const meta = JSON.parse(text);
    meta.pages = meta.pages.filter(
      (page) => !Object.hasOwn(articles, page) || flags[articles[page]],
    );
    return `${JSON.stringify(meta, null, 2)}\n`;
  }
  if (!flags.organization && file === 'src/app/(app)/layout.tsx') {
    text = text
      .replace(/^import .*workspace-switcher.*\n/m, '')
      .replace(/\{modules\.organization &&\s*\(?\s*<WorkspaceSwitcher[\s\S]*?\/>\s*\)?\}/, '')
      .replace('[workspace, organizations, searchEnabled]', '[workspace, , searchEnabled]');
  }
  if (file === 'src/app/sitemap.ts' && (!flags.docs || !flags.blog)) return sitemap(flags);
  if (!flags.blog && file === 'src/app/api/og/route.ts') {
    text = text
      .replace(/^import .* (?:blogSource|formatDate|modules) .*;\n/gm, '')
      .replace(/^ {2}if \(modules\.blog\) \{[\s\S]*?^ {2}\}\n/m, '');
  }
  if (!flags.mdx) {
    if (file === 'next.config.ts')
      text = text
        .replace(/^import .*fumadocs.*\n/m, '')
        .replace(/\/\/ Compiles the MDX[\s\S]+$/, 'export default nextConfig;\n');
    if (file === 'src/app/globals.css') text = text.replace(/^@import .*fumadocs.*\n/gm, '');
  }
  if (!flags.apiDocs) {
    if (file === 'src/components/settings/api-keys-panel.tsx' && !text.includes('modules.apiDocs'))
      text = text
        .replace(/<CardAction>[\s\S]*?<\/CardAction>/, '')
        .replace('BookOpen, ', '')
        .replace('  CardAction,\n', '');
    if (file === 'content/docs/features/public-api.mdx')
      text = text.replace(/The interactive reference[\s\S]*?## Add/, '## Add');
    if (file === 'next.config.ts')
      text = text.replace(/ {6}\{\n {8}\/\/ Scalar API[\s\S]*?\n {6}\},\n/, '');
    if (file === 'src/lib/api-v1-schemas.ts') {
      text = `${text
        .split('const json =')[0]
        .trimEnd()
        .replace(/^.*(?:zod-openapi|config\/site|\/\/ These schemas).*\n/gm, '')
        .replace(/const itemListSchema =[\s\S]*?(?=export function serializeItem)/, '')}\n`;
    }
  }
  if (!flags.analytics) {
    if (file === 'src/app/layout.tsx')
      text = text
        .replace(/^import .*page-view-tracker.*\n/m, '')
        .replace('ConsentGate, ', '')
        .replace(/^\s*\{(?:modules\.analytics|analyticsActive) && \([\s\S]*?\)\}\n/m, '\n');
    if (file === 'src/lib/features.test.ts')
      text = text
        .replace(/^import .*lib\/analytics.*\n/m, '')
        .replace(/describe\('analytics'[\s\S]*?^\}\);\n\n/m, '');
  }
  if (!flags.examples) {
    if (file === 'src/app/(marketing)/page.tsx') return home;
    if (file === 'src/app/(marketing)/layout.tsx')
      text = text.replace(/^ +<a [^>]*href="\/#[^"]+">[\s\S]*?<\/a>\n/gm, '');
    if (file === 'src/mocks/server.ts')
      text = text.replace(/import .*handlers.*\n\n/, '').replace('...handlers', '');
  }
  if (file.startsWith('e2e/')) {
    if (file === 'e2e/admin.spec.ts' && !flags.analytics) text = text.replace("'/analytics', ", '');
    if (file === 'e2e/workspace.spec.ts') {
      if (!flags.files) text = text.replace(', upload }', ' }');
      if (!flags.organization) text = text.replace('getEmailLink, ', '');
    }
    if (file === 'e2e/content.spec.ts' && !flags.organization)
      text = text
        .replace('/docs/features/organizations', '/docs/features/authentication')
        .replace("name: 'Organizations'", "name: 'Authentication'");
    const cases = {
      documentation: flags.docs,
      'API reference': flags.apiDocs,
      billing: flags.billing,
      'files stay': flags.files,
      'organization:': flags.organization,
      'page views': flags.analytics && flags.blog,
      'home page': flags.examples,
      nuqs: flags.examples,
      xstate: flags.examples,
    };
    text = text.replace(/^test\('([^']+)'[\s\S]*?^\}\);\n*/gm, (block, title) =>
      Object.entries(cases).some(([prefix, enabled]) => !enabled && title.startsWith(prefix))
        ? ''
        : block,
    );
  }
  return text;
}

export function* projectFiles(options) {
  const flags = { ...options.modules, mdx: options.modules.docs || options.modules.blog };
  for (const file of templateFiles()) {
    if (omit(file, flags)) continue;
    const data = fs.readFileSync(path.join(root, file));
    yield [
      file,
      data.includes(0)
        ? data
        : transform(file, data.toString().replaceAll('\r\n', '\n'), options, flags),
    ];
  }
}
