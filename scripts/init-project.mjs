#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { modules } from '../src/config/modules.ts';
import { presets, projectFiles, root, selectModules } from './project-template.mjs';

const help = `pnpm init:project [--name "My App"] [--slug my-app] [--dir ../my-app]
  [--preset ${Object.keys(presets).join('|')}]
  [--modules all|none|${Object.keys(modules).join(',')}]
  [--url https://example.org] [--github https://github.com/org/repo] [--dry-run]

Without --name, prompt for a new project. --modules replaces preset defaults.
Only a new directory outside the starter is accepted. Node 24+ and pnpm required.`;

async function prompt(args) {
  if (!process.stdin.isTTY) throw new Error('Supply --name for non-interactive use.');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    args.name = await rl.question('Project name: ');
    args.preset ??=
      (await rl.question(`Preset (${Object.keys(presets).join(', ')}) [saas]: `))
        .trim()
        .toLowerCase() || 'saas';
    const selected = selectModules(args.preset, args.modules);
    for (const key of Object.keys(selected)) {
      const answer = (
        await rl.question(`Include ${key}? ${selected[key] ? '[Y/n]' : '[y/N]'} `)
      ).trim();
      if (answer && !/^(yes|no|y|n)$/i.test(answer)) throw new Error('Expected yes or no.');
      if (answer) selected[key] = /^y/i.test(answer);
    }
    args.modules =
      Object.keys(selected)
        .filter((key) => selected[key])
        .join(',') || 'none';
    args.dir ??=
      (await rl.question('New directory [sibling named after project]: ')).trim() || undefined;
  } finally {
    rl.close();
  }
}

function webUrl(value) {
  const url = new URL(value);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    /[$"\\\s]/.test(value)
  ) {
    throw new Error('Expected an HTTP(S) URL without credentials or whitespace.');
  }
  return url.href.replace(/\/$/, '');
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv[0] === '--') argv.shift();
  const string = { type: 'string' };
  const { values: args } = parseArgs({
    args: argv,
    options: {
      name: string,
      slug: string,
      preset: string,
      modules: string,
      dir: string,
      url: string,
      github: string,
      help: { type: 'boolean', short: 'h' },
      'dry-run': { type: 'boolean' },
    },
  });
  if (args.help) return console.log(help);
  if (args.name === undefined) await prompt(args);
  const name = args.name.trim();
  if (!name || /[$"\\\r\n]/.test(name)) throw new Error('Invalid project name.');
  const slug =
    args.slug ??
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  if (!/^[a-z0-9][a-z0-9-]{0,213}$/.test(slug)) throw new Error('Supply a valid lowercase --slug.');
  const options = {
    name,
    slug,
    url: webUrl(args.url ?? 'http://localhost:5002'),
    github: webUrl(args.github ?? `https://github.com/your-org/${slug}`),
    modules: selectModules(args.preset ?? 'saas', args.modules),
  };
  const requested = path.resolve(args.dir ?? path.join(root, '..', slug));
  const target = path.join(fs.realpathSync(path.dirname(requested)), path.basename(requested));
  if (target === root || target.startsWith(root + path.sep))
    throw new Error('Choose a directory outside the starter.');
  if (fs.lstatSync(target, { throwIfNoEntry: false }))
    throw new Error('Destination already exists. Choose a new directory.');
  console.log(`Destination: ${target}`, options.modules);
  if (args['dry-run']) return;

  // Atomic reservation, no recursive creation or cleanup of an existing destination.
  fs.mkdirSync(target, { mode: 0o700 });
  for (const [file, data] of projectFiles(options)) {
    const dest = path.join(target, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, data, {
      flag: 'wx',
      mode: fs.statSync(path.join(root, file)).mode & 0o777,
    });
  }
  const run = { cwd: target, stdio: 'inherit' };
  const pnpm = process.env.npm_execpath;
  const install = [
    'install',
    '--lockfile-only',
    '--no-frozen-lockfile',
    '--ignore-scripts',
    '--ignore-workspace',
  ];
  if (pnpm && /^pnpm\.[cm]?js$/.test(path.basename(pnpm))) {
    execFileSync(process.execPath, [pnpm, ...install], run);
  } else {
    execFileSync('npx', ['--yes', 'pnpm@11.11.0', ...install], run);
  }
  const biome = path.join(root, 'node_modules/@biomejs/biome/bin/biome');
  if (fs.existsSync(biome))
    execFileSync(process.execPath, [biome, 'check', '--linter-enabled=false', '--write', '.'], run);
  console.log(
    'In the new directory: configure .env from .env.example, then run pnpm install --frozen-lockfile, pnpm db:migrate and pnpm dev.',
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
