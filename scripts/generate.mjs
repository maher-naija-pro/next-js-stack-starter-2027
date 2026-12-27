#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fieldTokens, fieldTypes, parseFields } from './crud-fields.mjs';

const usage = `Usage: pnpm generate crud <singular-name> [field:type ...]
Types: ${fieldTypes.join(', ')}. Add ? for an optional field. Default: name:string
Quote optional fields, since ? is a shell wildcard:
  pnpm generate crud product name:string price:float 'notes:text?' active:boolean`;
const schemaPath = 'prisma/schema.prisma';

function pluralize(name) {
  if (/[^aeiou]y$/.test(name)) return `${name.slice(0, -1)}ies`;
  return `${name}${/(s|x|z|ch|sh)$/.test(name) ? 'es' : 's'}`;
}

function names(name) {
  if (!/^[a-z]+(?:-[a-z]+)*$/.test(name) || name.length > 40) throw new Error(usage);
  const words = name.split('-');
  const capitalize = (word) => word[0].toUpperCase() + word.slice(1);
  const model = words.map(capitalize).join('');
  const delegate = model[0].toLowerCase() + model.slice(1);
  const reserved = [
    'string',
    'int',
    'float',
    'boolean',
    'datetime',
    'json',
    'bytes',
    'decimal',
    'bigint',
    'unsupported',
    'prisma',
    'prismaclient',
    'model',
    'enum',
    'type',
    'datasource',
    'generator',
    'constructor',
    'prototype',
    'then',
    'promise',
    'object',
    'number',
    'date',
    'symbol',
    'error',
    'array',
    'map',
    'set',
    'null',
    'undefined',
    'never',
    'any',
    'unknown',
  ];
  if (reserved.includes(model.toLowerCase())) throw new Error(`Reserved model name: ${model}`);
  return {
    Model: model,
    delegate,
    table: words.join('_'),
    relation: pluralize(delegate),
    slug: pluralize(name),
    title: capitalize(pluralize(name).replaceAll('-', ' ')),
  };
}

function render(file, tokens) {
  const template = fs.readFileSync(
    new URL(`./templates/crud/${file}.tpl`, import.meta.url),
    'utf8',
  );
  return template.replace(/__([a-zA-Z]+)__/g, (_, key) => {
    if (!Object.hasOwn(tokens, key)) throw new Error(`Unknown token: ${key}`);
    return tokens[key];
  });
}

function extendSchema(schema, tokens) {
  const { Model, table, relation } = tokens;
  const user = /^model\s+User\s*\{[^\n]*\n([^}]*?)^}/m.exec(schema);
  if (!user || !/^\s*id\s+String\s+@id\b/m.test(user[1])) {
    throw new Error('Expected the starter’s model User with a String @id.');
  }
  if (
    new RegExp(`^\\s*(?:model|enum|type|view)\\s+${Model}\\b`, 'im').test(schema) ||
    new RegExp(`@@map\\(\\s*"${table}"\\s*\\)`, 'i').test(schema) ||
    new RegExp(`^\\s*${relation}\\s`, 'im').test(user[1])
  ) {
    throw new Error(`Prisma model, table or User relation already exists: ${Model}`);
  }
  const newline = schema.includes('\r\n') ? '\r\n' : '\n';
  const start = user.index + user[0].indexOf('\n') + 1;
  const field = `  ${relation} ${Model}[]${newline}`;
  const model = render('model.prisma', tokens).replace(/\r?\n/g, newline);
  return schema.slice(0, start) + field + schema.slice(start).trimEnd() + newline.repeat(2) + model;
}

// Route groups do not contribute a URL segment. Check other groups as well as (app).
function checkRoute(dir, segments) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const target = path.join(dir, entry.name);
    if (entry.isDirectory() && /^\(.+\)$/.test(entry.name)) {
      checkRoute(target, segments);
    } else if (entry.name.toLowerCase() === segments[0]) {
      if (segments.length === 1 || !entry.isDirectory()) {
        throw new Error(`Path already exists: ${target}`);
      }
      checkRoute(target, segments.slice(1));
    }
  }
}

function generate(tokens) {
  const { slug, Model } = tokens;
  const page = `src/app/(app)/${slug}`;
  const api = `src/app/api/${slug}`;
  const lib = `src/lib/${slug}`;
  const files = [
    [`${page}/page.tsx`, 'page.tsx'],
    [`${page}/actions.ts`, 'actions.ts'],
    [`${page}/form.tsx`, 'form.tsx'],
    [`${page}/messages.ts`, 'messages.ts'],
    [`${lib}/index.ts`, 'index.ts'],
    [`${api}/route.ts`, 'collection.ts'],
    [`${api}/[id]/route.ts`, 'member.ts'],
    [`${api}/route.test.ts`, 'route.test.ts'],
    [`e2e/${slug}.spec.ts`, 'e2e.spec.ts'],
  ].map(([target, template]) => [target, render(template, tokens)]);

  for (const dir of [
    'e2e',
    'prisma',
    'src',
    'src/app',
    'src/app/(app)',
    'src/app/api',
    'src/lib',
  ]) {
    if (!fs.lstatSync(dir).isDirectory()) throw new Error(`Expected a real directory: ${dir}`);
  }
  const stat = fs.lstatSync(schemaPath);
  if (!stat.isFile()) throw new Error(`Expected a regular file: ${schemaPath}`);
  const schema = fs.readFileSync(schemaPath, 'utf8');
  const next = extendSchema(schema, tokens);
  checkRoute('src/app', [slug]);
  checkRoute('src/app', ['api', slug]);
  if (fs.readdirSync('src/lib').some((name) => name.toLowerCase().split('.')[0] === slug)) {
    throw new Error(`Module already exists: ${lib}`);
  }

  // Exclusive creation also serializes generator runs. Commit the schema last, by rename.
  const staging = `${schemaPath}.crud.tmp`;
  const fd = fs.openSync(staging, 'wx', stat.mode);
  const created = [];
  try {
    try {
      fs.writeFileSync(fd, next);
    } finally {
      fs.closeSync(fd);
    }
    for (const dir of [page, api, `${api}/[id]`, lib]) {
      fs.mkdirSync(dir);
      created.push(() => fs.rmdirSync(dir));
    }
    for (const [target, text] of files) {
      const output = fs.openSync(target, 'wx');
      created.push(() => fs.unlinkSync(target));
      try {
        fs.writeFileSync(output, text);
      } finally {
        fs.closeSync(output);
      }
    }
    if (fs.readFileSync(schemaPath, 'utf8') !== schema) {
      throw new Error('Prisma schema changed during generation. Retry with the latest schema.');
    }
    fs.renameSync(staging, schemaPath);
  } catch (error) {
    fs.unlinkSync(staging);
    for (const undo of created.reverse()) undo();
    throw error;
  }
  const biome = 'node_modules/@biomejs/biome/bin/biome';
  if (fs.existsSync(biome)) {
    const paths = files.map(([target]) => target);
    spawnSync(process.execPath, [biome, 'check', '--write', ...paths], { stdio: 'inherit' });
  }
  console.log(`Generated ${Model}: /${slug} and /api/${slug}`);
  console.log(`Next: pnpm db:migrate --name add_${tokens.table} && pnpm db:generate`);
  console.log(`Then: pnpm test ${api}/route.test.ts && pnpm test:e2e e2e/${slug}.spec.ts`);
}

const [command, name, ...fields] = process.argv.slice(2);
try {
  if (command === '--help' || command === '-h') {
    console.log(usage);
  } else {
    if (command !== 'crud' || !name) throw new Error(usage);
    generate({ ...names(name), ...fieldTokens(parseFields(fields)) });
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
