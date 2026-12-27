#!/usr/bin/env node
/**
 * Bootstrap script to personalize this Next.js boilerplate for a new project.
 *
 * Usage:
 *   pnpm init:project -- --name "Acme App" --slug acme-app --url https://acme.com --github https://github.com/acme/app
 */
import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) {
      args[key] = next;
      i += 1;
    } else {
      args[key] = 'true';
    }
  }
  return args;
}

function toSlug(input) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const args = parseArgs(process.argv.slice(2));
const name = args.name;

if (!name || args.help) {
  console.log(`Usage:
  pnpm init:project -- --name "My App" [--slug my-app] [--url https://myapp.com] [--github https://github.com/org/repo]

Updates:
  - package.json (name)
  - src/config/site.ts (name, fullName, url, links.github)
  - .env.example (NEXT_PUBLIC_APP_NAME, NEXT_PUBLIC_APP_URL)`);
  process.exit(args.help ? 0 : 1);
}

const slug = args.slug || toSlug(name);
const url = args.url || 'http://localhost:5002';
const github = args.github || `https://github.com/your-org/${slug}`;
const root = process.cwd();

// 1. Update package.json
const pkgPath = path.join(root, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
pkg.name = slug;
fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);

// 2. Update src/config/site.ts
const sitePath = path.join(root, 'src/config/site.ts');
let siteContent = fs.readFileSync(sitePath, 'utf8');
siteContent = siteContent
  .replace(
    /name: process\.env\.NEXT_PUBLIC_APP_NAME \?\? '[^']*'/,
    `name: process.env.NEXT_PUBLIC_APP_NAME ?? '${name.replace(/'/g, "\\'")}'`,
  )
  .replace(/fullName: '[^']*'/, `fullName: '${name.replace(/'/g, "\\'")}'`)
  .replace(
    /url: process\.env\.NEXT_PUBLIC_APP_URL \?\? '[^']*'/,
    `url: process.env.NEXT_PUBLIC_APP_URL ?? '${url}'`,
  )
  .replace(/github: '[^']*'/, `github: '${github}'`);
fs.writeFileSync(sitePath, siteContent);

// 3. Update .env.example
const envPath = path.join(root, '.env.example');
let envContent = fs.readFileSync(envPath, 'utf8');
envContent = envContent
  .replace(/NEXT_PUBLIC_APP_NAME="[^"]*"/, `NEXT_PUBLIC_APP_NAME="${name}"`)
  .replace(/NEXT_PUBLIC_APP_URL="[^"]*"/, `NEXT_PUBLIC_APP_URL="${url}"`);
fs.writeFileSync(envPath, envContent);

console.log(`Initialized project "${name}" (${slug}).`);
console.log('Next steps:');
console.log('  1. cp .env.example .env and fill in BETTER_AUTH_SECRET');
console.log('  2. docker compose up -d postgres');
console.log('  3. pnpm db:migrate && pnpm db:seed');
console.log('  4. pnpm hooks:install');
console.log('  5. pnpm dev');
