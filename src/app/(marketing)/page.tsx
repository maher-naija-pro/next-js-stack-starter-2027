import {
  ArrowRight,
  ArrowUpCircle,
  BadgeCheck,
  BarChart3,
  Bell,
  Bot,
  Boxes,
  Braces,
  CalendarDays,
  ChartNoAxesColumn,
  Clock,
  Component,
  Container,
  CreditCard,
  Database,
  FileSpreadsheet,
  FileText,
  Flag,
  FlaskConical,
  GitBranch,
  GitCommitHorizontal,
  HardDrive,
  HardDriveDownload,
  KeyRound,
  Languages,
  Layers,
  LineChart,
  ListChecks,
  Lock,
  type LucideIcon,
  Mail,
  MousePointerClick,
  Network,
  Palette,
  Radio,
  RefreshCw,
  Route,
  ScrollText,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Star,
  Table,
  Timer,
  Webhook,
  Workflow,
} from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';

import { AuthStatus } from '@/components/auth-status';
import { ContactForm } from '@/components/contact-form';
import { Counter } from '@/components/counter';
import { ExampleQuery } from '@/components/example-query';
import { OnboardingWizard } from '@/components/onboarding-wizard';
import { TabFilter } from '@/components/tab-filter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { authEnabled, databaseEnabled } from '@/config/features';
import { siteConfig } from '@/config/site';
import { getMarketingMessages, type MarketingItem } from '@/i18n/messages/marketing';
import { getServerLocale } from '@/i18n/server';

type StackItem = {
  /** Description key in src/i18n/messages/marketing.ts */
  key: MarketingItem;
  name: string;
  version: string;
  icon: LucideIcon;
  /** Installed and wired up, as opposed to a documented option. */
  included?: boolean;
};

type CategoryGroup = {
  id: 'devops' | 'platform' | 'ui';
  accent: string;
  ring: string;
  items: StackItem[];
};

const CORE_STACK: StackItem[] = [
  {
    key: 'next',
    name: 'Next.js + React',
    version: '16.5 · 19.3',
    icon: Layers,
  },
  {
    key: 'typescript',
    name: 'TypeScript',
    version: '7.1',
    icon: Braces,
  },
  {
    key: 'tailwind',
    name: 'Tailwind CSS',
    version: 'v4.3',
    icon: Palette,
  },
  {
    key: 'shadcn',
    name: 'shadcn/ui',
    version: '4.24',
    icon: Component,
  },
  {
    key: 'postgres',
    name: 'PostgreSQL',
    version: '18.4',
    icon: Database,
  },
  {
    key: 'prisma',
    name: 'Prisma ORM',
    version: '7.10',
    icon: Boxes,
  },
  {
    key: 'betterAuth',
    name: 'Better Auth',
    version: '1.7',
    icon: ShieldCheck,
  },
  {
    key: 'query',
    name: 'TanStack Query',
    version: '5.108',
    icon: Network,
  },
  {
    key: 'state',
    name: 'Zustand · nuqs · XState',
    version: 'client state',
    icon: Workflow,
  },
  {
    key: 'zod',
    name: 'Zod + Env Validation',
    version: '4.6',
    icon: BadgeCheck,
  },
  {
    key: 'rhf',
    name: 'React Hook Form',
    version: '7.94',
    icon: ListChecks,
  },
  {
    key: 'testing',
    name: 'Vitest + Playwright',
    version: 'test',
    icon: FlaskConical,
  },
  {
    key: 'logging',
    name: 'Pino + Rate Limit',
    version: 'prod ops',
    icon: ScrollText,
  },
  {
    key: 'biome',
    name: 'Biome + Lefthook',
    version: '2.6',
    icon: Sparkles,
  },
  {
    key: 'docker',
    name: 'Docker + Compose',
    version: 'v2',
    icon: Container,
  },
];

const OPTIONAL_GROUPS: CategoryGroup[] = [
  {
    id: 'devops',
    accent: 'text-sky-500',
    ring: 'group-hover:border-sky-500/40',
    items: [
      {
        key: 'turborepo',
        name: 'Turborepo + pnpm',
        version: '2.10 · 11.11',
        icon: Boxes,
      },
      {
        key: 'fumadocs',
        name: 'Fumadocs',
        version: '17.0',
        icon: FileText,
        included: true,
      },
      {
        key: 'ncu',
        name: 'npm-check-updates',
        version: '23.1',
        icon: ArrowUpCircle,
        included: true,
      },
      {
        key: 'sops',
        name: 'SOPS + age',
        version: '3.13 · 1.3',
        icon: Lock,
      },
      {
        key: 'pgbackrest',
        name: 'pgBackRest',
        version: '2.58',
        icon: HardDriveDownload,
        included: true,
      },
      {
        key: 'lefthook',
        name: 'lefthook',
        version: '2.3',
        icon: GitBranch,
        included: true,
      },
      {
        key: 'changesets',
        name: 'Changesets',
        version: '2.31',
        icon: GitCommitHorizontal,
      },
    ],
  },
  {
    id: 'platform',
    accent: 'text-emerald-500',
    ring: 'group-hover:border-emerald-500/40',
    items: [
      {
        key: 'stripe',
        name: 'Stripe',
        version: '23.4',
        icon: CreditCard,
        included: true,
      },
      {
        key: 'email',
        name: 'Resend + React Email',
        version: '6.11',
        icon: Mail,
        included: true,
      },
      {
        key: 'pgboss',
        name: 'pg-boss',
        version: '12.43',
        icon: Clock,
        included: true,
      },
      {
        key: 'errors',
        name: 'Errors & audit log',
        version: 'built-in',
        icon: ScrollText,
        included: true,
      },
      {
        key: 'sse',
        name: 'SSE + LISTEN/NOTIFY',
        version: 'native',
        icon: Radio,
        included: true,
      },
      {
        key: 'notifications',
        name: 'Notifications inbox',
        version: 'native',
        icon: Bell,
        included: true,
      },
      {
        key: 'webhooks',
        name: 'Outbound webhooks',
        version: 'standard',
        icon: Webhook,
      },
      {
        key: 'search',
        name: 'Search: FTS + pgvector',
        version: '0.8',
        icon: Search,
        included: true,
      },
      {
        key: 'ai',
        name: 'Vercel AI SDK',
        version: '7.0',
        icon: Bot,
      },
      {
        key: 'i18n',
        name: 'i18n (EN / FR)',
        version: 'built-in',
        icon: Languages,
        included: true,
      },
      {
        key: 'analytics',
        name: 'Analytics',
        version: 'built-in',
        icon: ChartNoAxesColumn,
        included: true,
      },
      {
        key: 'storage',
        name: 'File storage',
        version: 'sharp 0.35',
        icon: HardDrive,
        included: true,
      },
      {
        key: 'altcha',
        name: 'ALTCHA',
        version: '3.9',
        icon: Shield,
        included: true,
      },
      {
        key: 'rateLimit',
        name: 'rate-limiter-flexible',
        version: '11.9',
        icon: Timer,
        included: true,
      },
      {
        key: 'casl',
        name: 'CASL',
        version: '7.0',
        icon: KeyRound,
      },
      {
        key: 'flags',
        name: 'Feature flags',
        version: '4.7',
        icon: Flag,
        included: true,
      },
    ],
  },
  {
    id: 'ui',
    accent: 'text-amber-500',
    ring: 'group-hover:border-amber-500/40',
    items: [
      {
        key: 'table',
        name: 'TanStack Table',
        version: '9.3',
        icon: Table,
        included: true,
      },
      {
        key: 'recharts',
        name: 'Recharts',
        version: '3.11',
        icon: BarChart3,
        included: true,
      },
      {
        key: 'motion',
        name: 'Motion',
        version: '12.42',
        icon: Sparkles,
      },
      {
        key: 'dnd',
        name: 'dnd-kit',
        version: '6.3',
        icon: MousePointerClick,
      },
      {
        key: 'dates',
        name: 'date-fns',
        version: '4.4',
        icon: CalendarDays,
      },
      {
        key: 'pdf',
        name: 'react-pdf',
        version: '4.9',
        icon: FileText,
        included: true,
      },
      {
        key: 'csv',
        name: 'Papa Parse',
        version: '5.7',
        icon: FileSpreadsheet,
        included: true,
      },
      {
        key: 'driver',
        name: 'driver.js',
        version: '1.6',
        icon: Route,
      },
      {
        key: 'openapi',
        name: 'zod-openapi + Scalar',
        version: '6.0',
        icon: LineChart,
        included: true,
      },
    ],
  },
];

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-medium tracking-[0.2em] text-muted-foreground uppercase">
        {eyebrow}
      </p>
      <h2 className="font-heading mt-3 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
        {title}
      </h2>
      <p className="mt-4 text-pretty text-base leading-relaxed text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

export default async function Home() {
  const t = getMarketingMessages(await getServerLocale());
  const hasAuth = authEnabled();
  const hasDb = databaseEnabled();
  const included = OPTIONAL_GROUPS.flatMap((group) => group.items).filter((item) => item.included);
  const stats = [
    { value: String(CORE_STACK.length), label: t.stats.layers },
    { value: String(included.length), label: t.stats.features },
    { value: t.stats.selfHost, label: t.stats.selfHostHint },
    { value: t.stats.date, label: t.stats.dateHint },
  ];

  return (
    <main id="top" className="flex-1">
      {/* ---- Hero ---- */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-dotgrid [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,black,transparent)]" />
        <div
          className="glow-blob top-[-6rem] left-1/4 size-72 bg-indigo-500/40"
          aria-hidden="true"
        />
        <div className="glow-blob top-10 right-1/4 size-72 bg-violet-500/30" aria-hidden="true" />

        <div className="relative mx-auto flex w-full max-w-6xl flex-col items-center px-6 pt-20 pb-20 text-center sm:pt-28">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <a
              href="#ai"
              className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-600 shadow-sm backdrop-blur transition-colors hover:bg-indigo-500/15 dark:text-indigo-300"
            >
              <Sparkles className="size-3.5" />
              {t.hero.ai}
            </a>
            <a
              href="#optional"
              className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/60 px-3 py-1 text-xs text-muted-foreground shadow-sm backdrop-blur transition-colors hover:text-foreground"
            >
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
              </span>
              {t.hero.verified}
            </a>
          </div>

          <h1 className="font-heading mt-6 max-w-4xl text-balance text-4xl leading-[1.05] font-bold tracking-tight sm:text-6xl">
            {t.hero.titleStart} <span className="text-brand-gradient">{t.hero.titleAccent}</span>,
            <br className="hidden sm:block" /> {t.hero.titleEnd}
          </h1>

          <p className="mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground">
            {t.hero.description}
          </p>

          <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row">
            {hasAuth && (
              <Button asChild size="lg" className="h-11 px-5 text-sm">
                <Link href="/register">
                  {t.hero.primary}
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            )}
            <Button
              asChild
              size="lg"
              variant={hasAuth ? 'outline' : 'default'}
              className="h-11 px-5 text-sm"
            >
              <a href="#live">{t.hero.secondary}</a>
            </Button>
          </div>

          <code className="mt-8 rounded-lg border border-border/70 bg-muted/50 px-4 py-2 font-mono text-sm text-muted-foreground">
            <span className="text-emerald-500">$</span> pnpm init:project -- --name &quot;My
            App&quot;
          </code>

          {/* Stats strip */}
          <dl className="mt-16 grid w-full max-w-3xl grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border/70 bg-border/70 sm:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="bg-background px-4 py-6 text-center">
                <dt className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
                  {s.value}
                </dt>
                <dd className="mt-1 text-xs text-muted-foreground">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ---- Mandatory Core Stack ---- */}
      <section id="core" className="mx-auto w-full max-w-6xl scroll-mt-20 px-6 py-24">
        <SectionHeading
          eyebrow={t.core.eyebrow}
          title={t.core.title}
          description={t.core.description}
        />

        <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CORE_STACK.map((item, i) => {
            const Icon = item.icon;
            const wide = i === 0 ? 'lg:col-span-2' : '';
            return (
              <div
                key={item.name}
                className={`group relative flex flex-col gap-3 rounded-2xl border border-border/70 bg-card p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-500/40 hover:shadow-lg hover:shadow-indigo-500/5 ${wide}`}
              >
                <div className="flex items-center justify-between">
                  <span className="grid size-10 place-items-center rounded-xl border border-border/60 bg-muted/40 text-indigo-500 transition-colors group-hover:border-indigo-500/30">
                    <Icon className="size-5" />
                  </span>
                  <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[0.7rem] text-muted-foreground">
                    {item.version}
                  </span>
                </div>
                <div>
                  <h3 className="font-heading text-base font-semibold tracking-tight">
                    {item.name}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {t.items[item.key]}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ---- Optional Additions ---- */}
      <section id="optional" className="scroll-mt-20 border-y border-border/60 bg-muted/30 py-24">
        <div className="mx-auto w-full max-w-6xl px-6">
          <SectionHeading
            eyebrow={t.optional.eyebrow}
            title={t.optional.title}
            description={t.optional.description}
          />

          <div className="mt-14 flex flex-col gap-16">
            {OPTIONAL_GROUPS.map((group) => (
              <div key={group.id}>
                <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 border-b border-border/60 pb-3">
                  <h3 className="font-heading text-xl font-semibold tracking-tight">
                    {t.optional[group.id]}
                  </h3>
                  <p className="text-sm text-muted-foreground">{t.optional[`${group.id}Hint`]}</p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.name}
                        className={`group flex items-start gap-3 rounded-xl border border-border/70 bg-card p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${group.ring}`}
                      >
                        <span
                          className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg border border-border/60 bg-muted/40 ${group.accent}`}
                        >
                          <Icon className="size-4.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <h4 className="text-sm leading-tight font-semibold tracking-tight">
                              {item.name}
                            </h4>
                            <span className="shrink-0 font-mono text-[0.65rem] text-muted-foreground">
                              {item.version}
                            </span>
                            {item.included && (
                              <span className="shrink-0 rounded-full bg-emerald-500/10 px-1.5 text-[0.65rem] font-medium text-emerald-700 dark:text-emerald-300">
                                {t.included}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                            {t.items[item.key]}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---- Philosophy ---- */}
      <section id="philosophy" className="mx-auto w-full max-w-6xl scroll-mt-20 px-6 py-24">
        <SectionHeading
          eyebrow={t.philosophy.eyebrow}
          title={t.philosophy.title}
          description={t.philosophy.description}
        />
        <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              icon: Database,
              title: t.philosophy.databaseTitle,
              body: t.philosophy.databaseBody,
            },
            {
              icon: Lock,
              title: t.philosophy.ownTitle,
              body: t.philosophy.ownBody,
            },
            {
              icon: RefreshCw,
              title: t.philosophy.upgradeTitle,
              body: t.philosophy.upgradeBody,
            },
          ].map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                className="relative overflow-hidden rounded-2xl border border-border/70 bg-card p-6"
              >
                <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground">
                  <Icon className="size-5" />
                </span>
                <h3 className="font-heading mt-4 text-lg font-semibold tracking-tight">
                  {p.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ---- AI-optimized ---- */}
      <section id="ai" className="scroll-mt-20 border-t border-border/60 py-24">
        <div className="mx-auto w-full max-w-6xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-300">
              <Sparkles className="size-3.5" />
              {t.hero.ai}
            </span>
            <h2 className="font-heading mt-4 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
              {t.ai.title} <span className="text-brand-gradient">{t.ai.titleAccent}</span>
            </h2>
            <p className="mt-4 text-pretty text-base leading-relaxed text-muted-foreground">
              {t.ai.description}
            </p>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                icon: Braces,
                title: t.ai.agentTitle,
                body: t.ai.agentBody,
              },
              {
                icon: Sparkles,
                title: t.ai.skillTitle,
                body: t.ai.skillBody,
              },
              {
                icon: Bot,
                title: t.ai.featuresTitle,
                body: t.ai.featuresBody,
              },
            ].map((c) => {
              const Icon = c.icon;
              return (
                <div
                  key={c.title}
                  className="group relative overflow-hidden rounded-2xl border border-border/70 bg-card p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-500/40 hover:shadow-lg hover:shadow-indigo-500/5"
                >
                  <span className="grid size-11 place-items-center rounded-xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-500">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="font-heading mt-4 text-lg font-semibold tracking-tight">
                    {c.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{c.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---- Live demos (the wired components) ---- */}
      <section id="live" className="scroll-mt-20 border-t border-border/60 bg-muted/30 py-24">
        <div className="mx-auto w-full max-w-5xl px-6">
          <SectionHeading
            eyebrow={t.live.eyebrow}
            title={t.live.title}
            description={t.live.description}
          />

          <div className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-2">
            {hasAuth && (
              <Card>
                <CardHeader>
                  <CardTitle>{t.live.auth}</CardTitle>
                  <CardDescription>{t.live.authHint}</CardDescription>
                </CardHeader>
                <CardContent>
                  <AuthStatus />
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle>{t.live.client}</CardTitle>
                <CardDescription>{t.live.clientHint}</CardDescription>
              </CardHeader>
              <CardContent>
                <Counter />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t.live.url}</CardTitle>
                <CardDescription>{t.live.urlHint}</CardDescription>
              </CardHeader>
              <CardContent>
                <Suspense fallback={null}>
                  <TabFilter />
                </Suspense>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t.live.server}</CardTitle>
                <CardDescription>{t.live.serverHint}</CardDescription>
              </CardHeader>
              <CardContent>
                <ExampleQuery />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t.live.flow}</CardTitle>
                <CardDescription>{t.live.flowHint}</CardDescription>
              </CardHeader>
              <CardContent>
                <OnboardingWizard />
              </CardContent>
            </Card>

            {hasDb && (
              <Card>
                <CardHeader>
                  <CardTitle>{t.live.forms}</CardTitle>
                  <CardDescription>{t.live.formsHint}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ContactForm />
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </section>

      {/* ---- Final CTA ---- */}
      <section className="mx-auto w-full max-w-6xl px-6 py-24">
        <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-primary px-6 py-16 text-center text-primary-foreground">
          <div
            className="glow-blob top-0 left-1/2 size-72 -translate-x-1/2 bg-violet-500/40"
            aria-hidden="true"
          />
          <h2 className="font-heading relative mx-auto max-w-2xl text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            {t.cta.title}
          </h2>
          <p className="relative mx-auto mt-4 max-w-xl text-pretty text-sm leading-relaxed text-primary-foreground/80">
            {t.cta.descriptionStart} <code className="font-mono">pnpm init:project</code>{' '}
            {t.cta.descriptionMiddle} <code className="font-mono">add-stack-component</code>{' '}
            {t.cta.descriptionEnd}
          </p>
          <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" variant="secondary" className="h-11 px-5 text-sm">
              <a href={siteConfig.links.github} target="_blank" rel="noreferrer">
                <Star className="size-4" />
                {t.cta.clone}
              </a>
            </Button>
            {hasAuth && (
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-11 border-primary-foreground/30 bg-transparent px-5 text-sm text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
              >
                <Link href="/dashboard">{t.cta.dashboard}</Link>
              </Button>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
