# Create a project

Use Node 24+ and the pinned pnpm version from the full starter. `pnpm init:project`
asks for a name, a preset, each optional module and a destination. Supplying
`--name` instead runs unattended. Examples:

```sh
pnpm init:project --name "Acme" --preset saas --dry-run
pnpm init:project --name "Acme" --preset saas --dir ../acme
pnpm init:project --name "Notes" --preset custom --modules blog,docs,analytics
pnpm init:project --name "Service" --preset rest-api --url https://service.example.org
```

`--slug` sets the package name and default sibling directory. `--url` sets the
app and auth URL defaults; `--github` changes the repository link. `--modules`
**replaces** the preset with an exact comma-separated list, `none`, or `all`.
`examples` is opt-in, including the counter, query endpoint, tab filter, wizard
and starter showcase. Without it the generated homepage is a simple starting point.

| Preset | Default modules |
| --- | --- |
| `saas` | files, billing, blog, docs, support, analytics, organization, apiDocs |
| `landing` | analytics |
| `ecommerce` | files, billing, support, analytics |
| `internal` | files, organization, support |
| `blog` | blog, analytics |
| `docs` | docs, apiDocs |
| `rest-api` | apiDocs |
| `custom` | none |

These select starter features, not separate products. Ecommerce provides Stripe
subscriptions, not a catalog or cart. REST API retains the web UI. All presets
keep authentication, account management, workspace data boundaries, dashboard,
admin, jobs, search, REST item handlers and the existing Prisma schema/migrations.
Use a **fresh database**; pruning billing also removes Stripe cancellation hooks.

## Safety and setup

The parent directory must exist. The CLI resolves its real path, refuses paths
inside the starter and reserves a **new** directory exclusively, even if an
existing directory is empty. There is no force, in-place update or cleanup mode.
`--dry-run` checks options and shows the destination and switches without writing.
Only template directories and selected root files are copied, including local
edits. Symlinks, installed dependencies, generated clients, Git history, build
outputs, local `.env` files and the bootstrap CLI are excluded. Use a trusted
starter checkout; review any private material embedded in source or assets.

The CLI updates the new lockfile using pnpm with lifecycle scripts disabled
(registry access may be needed), and runs Biome if installed in the starter.
If a step fails, the incomplete directory is left for inspection. Retry with a
new path. In the generated directory, configure `.env` from `.env.example`,
including a fresh auth secret and database URL, then run:

```sh
pnpm install --frozen-lockfile
docker compose up -d postgres
pnpm db:migrate
pnpm typecheck
pnpm test
pnpm dev
```

## Module boundaries

`src/config/modules.ts` contains public build-time booleans and `moduleRoutes`.
The proxy and navigation can use `isRouteEnabled(pathname)` for exact paths and
their descendants. This is not a replacement for authorization. Changing a flag
in a complete checkout does not uninstall code or packages; changing it back in a
pruned copy cannot restore omitted files. Generate a new copy from the full starter.

`scripts/project-template.mjs` maps route prefixes to App Router folders (ignoring
route groups), omits owned components, and adapts shared files and tests during
copy. Stripe, its job and environment settings belong to `billing`. Scalar and
OpenAPI generation belong to `apiDocs`, not REST validation. Fumadocs and MDX
are removed only when **both** blog and docs are off. Avatar storage and Sharp,
dashboard charts, TanStack Query, Better Auth plugins and shared translations
remain. Historical migrations, shared models and general starter documentation
are not rewritten to erase all references to disabled functionality.

When adding a module, update the flags, routes, preset defaults, ownership and
shared-file transformations together. Run `pnpm test scripts/project-template.test.mjs`
and verify a fresh generated project's frozen install and typecheck.
