# next-js-stack-starter-2027

[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![CI](https://github.com/maher-naija-pro/next-js-stack-starter-2027/actions/workflows/ci.yml/badge.svg)](https://github.com/maher-naija-pro/next-js-stack-starter-2027/actions/workflows/ci.yml)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![GitHub stars](https://img.shields.io/github/stars/maher-naija-pro/next-js-stack-starter-2027?style=social)](https://github.com/maher-naija-pro/next-js-stack-starter-2027)

> **The Next.js starter built for AI coding agents — auth, billing, organizations, search and background jobs already work. Need more? Type "Add Motion" in Claude Code and it's installed, wired, and verified.**

<!-- TODO: replace with a <30s GIF of `Add Motion to this project` running end-to-end in Claude Code (record → convert → drop in ./docs/demo.gif) -->
<a href="https://next-js-stack-starter-2026.vercel.app/">
  <img src="./docs/hero.png" alt="Next.js Stack Starter 2027 — the Next.js stack that ships, not the one that gambles" />
</a>

## Why this exists

Every tool was chosen against the same five filters, in priority order:

1. **Compatible with the latest Next.js & its ecosystem** — App Router, React Server Components, Server Actions. No legacy choices bolted on.
2. **Open source & permissively licensed** — MIT / Apache-2.0 / BSD only. No BSL, SSPL, or "open-core with a paywall" traps.
3. **Fewer extra dependencies** — reuse what's already in the stack over adding new moving parts (Postgres does jobs *and* search, not Redis/Elastic).
4. **No external services** where avoidable — the minimal production footprint is just **the Next.js app + PostgreSQL**.
5. **No mandatory SaaS / hosted APIs** — the app runs without any. **Stripe** (billing), **Resend** (email delivery) and an embeddings API (semantic search) are only used once you set their keys.

On top of that, this starter is built to be built *with* AI, and to ship AI features:

- **Agent-friendly codebase.** Strict TypeScript, Zod schemas, and generated Prisma types give AI coding agents (like Claude Code) a tight, type-checked feedback loop. Biome lints in milliseconds and conventions stay consistent, so generated code fits the existing patterns instead of fighting them.
- **Extensible by asking.** The `add-stack-component` Claude Code skill installs and wires optional pieces on demand, following the repo's own conventions — see [Adding optional components](#adding-optional-components).
- **Ready for AI features.** **pgvector** is included and powers hybrid search (keywords + embeddings). Add the **Vercel AI SDK** on demand for chat, tool calls, and structured output on the Postgres you already run. ⚠️ AI features always need a model provider: a hosted API (billed per token) or a self-hosted Ollama.

## Stack

| Layer | Tools |
|---|---|
| Framework | Next.js (App Router, RSC), React, TypeScript (strict) |
| Styling / UI | Tailwind CSS, shadcn/ui |
| Database / ORM | PostgreSQL, Prisma |
| Auth | Better Auth |
| Data & state | TanStack Query, Zustand, nuqs, XState Store, Zod, React Hook Form |
| Testing | Vitest, Playwright, MSW, Faker |
| Tooling | Biome, Docker, Lefthook |
| Billing & email | Stripe, React Email (delivered by Resend) |
| Jobs & notifications | pg-boss, Server-Sent Events + Postgres `NOTIFY`, web-push |
| Search | Postgres full-text + `pg_trgm`, pgvector |
| Tables, charts & exports | TanStack Table, Recharts, React PDF, Papa Parse |
| Docs & API | Fumadocs, Scalar, zod-openapi |
| Security & operations | ALTCHA, rate-limiter-flexible, Flags SDK, T3 Env, Pino, pgBackRest |

![The complete stack. Core: Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, PostgreSQL, Prisma, Better Auth, TanStack Query, Zustand, nuqs, XState Store, Zod, React Hook Form, Vitest, Playwright, MSW, Faker, Biome, Docker. Included features: Stripe, React Email, pg-boss, pgvector, TanStack Table, Recharts, Fumadocs, Scalar, React PDF, Papa Parse, sharp, web-push, Flags SDK, ALTCHA, rate-limiter-flexible, Pino, T3 Env, axe-core, pgBackRest, Lefthook](./docs/stack.png)

Every tool was deliberately chosen, not just defaulted to — see [STACK.md](./STACK.md) for the reasoning behind each pick.

**How it's organized:**

- ✅ **Core stack** — the foundation of every app.
- ✅ **Included features** — already integrated. Leave out the modules you don't need when you [create a project](#create-your-own-project).
- ➕ **On demand** — not installed: Vercel AI SDK, Motion, dnd-kit, Turborepo, and more. See [Adding optional components](#adding-optional-components).

## What's included

- **Accounts** — email/password, GitHub and Google sign-in, email verification, two-factor, passkeys, sessions, data export, and account deletion
- **Organizations** — workspaces, members, invitations, teams, and roles
- **Billing** — Stripe subscriptions for a user or an organization
- **Files** — uploads, image editing, version history, and trash
- **Search** — full-text, typo-tolerant, and optional semantic search
- **Notifications** — real-time inbox, email, and web push
- **Support** — tickets with attachments
- **Admin** — users, audit log, errors, analytics, feature flags, and maintenance mode
- **Public API** — API keys, REST endpoints, and a generated OpenAPI reference
- **Content** — home page, blog, docs, and legal pages, with the interface in English and French

The guides for each feature are in [`content/docs`](./content/docs), served at `/docs`.

## Getting started

You need Node.js 24+, pnpm, and Docker.

```bash
pnpm install

cp .env.example .env    # then set BETTER_AUTH_SECRET (openssl rand -base64 32)

# Start local Postgres 18 (the first run builds the image with pgvector and pgBackRest)
docker compose up -d --wait postgres

pnpm db:migrate         # applies prisma/migrations
pnpm db:seed            # seeds the demo accounts and data

pnpm dev                # http://localhost:5002
```

| Demo account | Password | Role |
|---|---|---|
| `demo@example.com` | `DemoPassword123!` | User, owner of the "Acme" organization |
| `admin@example.com` | `AdminPassword123!` | Admin |

Without `RESEND_API_KEY`, emails (verification, password reset, invitations) are printed in the server logs.

### Create your own project

`pnpm init:project` copies the starter to a new directory with only the modules you choose, from a preset (`saas`, `landing`, `ecommerce`, `internal`, `blog`, `docs`, `rest-api`) or a custom list:

```bash
pnpm init:project --name "Acme" --preset saas --dir ../acme
```

See [docs/modules.md](./docs/modules.md) for the presets and options.

Other useful scripts:

```bash
pnpm lint             # Biome check
pnpm lint:fix         # Biome check --write
pnpm typecheck        # TypeScript
pnpm test             # Vitest unit tests
pnpm test:e2e         # Playwright e2e tests (starts its own dev server)
pnpm test:a11y        # axe-core accessibility checks
pnpm build            # production build (Next.js standalone output)
pnpm db:studio        # Prisma Studio
pnpm search:reindex   # compute the missing embeddings for semantic search
pnpm hooks:install    # install the Lefthook git hooks

# Prisma model, API, page, forms, unit and E2E tests; then run pnpm db:migrate
pnpm generate crud product name:string price:float 'notes:text?' active:boolean
```

Field types for `pnpm generate crud`: `string`, `text`, `int`, `float`, `boolean`, `date`. A trailing `?` makes a field optional.

To run the whole thing in Docker (app + Postgres):

```bash
docker compose up -d
```

### Production deployment

`docker-compose.yml` is dev-friendly by default (exposed DB port, fallback secrets). For a real deployment, layer `docker-compose.prod.yml` on top — it requires real secrets (fails loudly if unset), removes the DB's host port, adds resource limits, log rotation, container hardening (read-only root FS, no-new-privileges), and scheduled pgBackRest backups (see [Backups](./content/docs/operations/backups.mdx)):

```bash
export POSTGRES_PASSWORD=$(openssl rand -base64 24)
export BETTER_AUTH_SECRET=$(openssl rand -base64 32)
export BETTER_AUTH_URL=https://your-real-domain.com

# Apply the database migrations, then start everything
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile migrate run --rm --build migrate
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

The app exposes `/api/health` (checked by the Dockerfile's `HEALTHCHECK` and useful for a load balancer/orchestrator) — it pings the DB, not just process liveness (with the database disabled, it returns `200` and `"database": "disabled"`). For Kubernetes-style probes, use `/api/health/live`, `/api/health/ready` and `/api/health/startup`. Administrators can check external services and enable maintenance mode at `/admin/operations`.

Before publishing, replace the bracketed placeholders in `src/config/legal.ts` and have the texts reviewed.

### Running without a database (Vercel showcase)

Two environment variables switch off everything that needs PostgreSQL or Better Auth, so the public site can be deployed on its own:

| Variable | Default | When `false` |
|---|---|---|
| `DATABASE_ENABLED` | `false` on Vercel, `true` elsewhere | No PostgreSQL: background jobs, analytics, the contact form and maintenance mode are off. Auth is off too. `DATABASE_URL` is not required. |
| `AUTH_ENABLED` | `false` on Vercel, `true` elsewhere | No sign-in, dashboard, admin or REST API. `BETTER_AUTH_SECRET` is not required. |

The home page, blog, docs, legal pages and health checks keep working; routes that need a disabled feature return `404`, and links to them are hidden on the public pages.

To run the full app on Vercel, set both variables to `true`, along with `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL`, and apply the migrations to that database with `prisma migrate deploy`.

If you add a public route that needs neither feature, list it in `PUBLIC_ROUTES` in `src/config/features.ts`; otherwise it returns `404` while auth is off.

## Adding optional components

STACK.md's **Optional Additions** lists picks for Dev & Ops Tooling, Platform Services, and UI & App Libraries. Many are [already included](#whats-included); the others are added on demand via the `add-stack-component` Claude Code skill (`.claude/skills/add-stack-component/`): Vercel AI SDK, Motion, dnd-kit, date-fns, driver.js, CASL, Turborepo, Changesets, SOPS, GlitchTip, Umami, SeaweedFS, and more.

**Usage:** in Claude Code, just ask — e.g.:

```
Add Motion and dnd-kit to this project
```
```
/add-stack-component
```

If you don't name specific components, it asks which category and which items interest you, then for each one:

1. Checks whether it's already installed (skips cleanly if so)
2. Installs the package(s) via `pnpm`, versioned to match STACK.md
3. Wires up minimal working integration code following this project's existing conventions — reusing `src/lib/prisma.ts` and `src/lib/auth.ts` rather than creating parallel clients, respecting the "zero-dependency default → heavier upgrade" pattern (e.g. it won't add a Redis-backed error tracker when the Postgres-only default covers it, unless you ask for the upgrade)
4. Flags before adding any **new Docker service** to `docker-compose.yml` — some optional components (GlitchTip, Umami, SeaweedFS) need one; most don't
5. Runs `pnpm lint`, a typecheck, and `pnpm build` to confirm nothing broke
6. Reports what was installed, what files changed, and any env vars you need to fill in with real values

The skill never substitutes a different tool than what STACK.md specifies — if it thinks something better exists now, it'll ask rather than silently swap it in. Per-component install/integration details live in `.claude/skills/add-stack-component/references/` (one file per category) if you want to read them yourself before asking.

See [STACK.md](./STACK.md) for the full list and the reasoning behind each pick.

**🔗 Live demo → [next-js-stack-starter-2026.vercel.app](https://next-js-stack-starter-2026.vercel.app/)** (public site only: the demo runs without a database, so sign-in and the dashboard are disabled)

