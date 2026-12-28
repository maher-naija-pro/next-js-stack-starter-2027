export const siteConfig = {
  name: process.env.NEXT_PUBLIC_APP_NAME ?? 'Stack 2027',
  fullName: 'Next.js Stack Starter 2027',
  description:
    'A production-proven Next.js 16 + React 19 boilerplate: TypeScript, Tailwind v4, shadcn/ui, Postgres, Prisma, Better Auth, TanStack Query, Zod, and self-host-first tooling.',
  url: process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:5002',
  defaultLocale: 'en' as const,
  author: 'Next.js Stack Starter',
  links: {
    github: 'https://github.com/maher-naija-pro/next-js-stack-starter-2027',
    docs: '/docs',
  },
  marketingNav: [
    { labelKey: 'nav.core', href: '/#core' },
    { labelKey: 'nav.optional', href: '/#optional' },
    { labelKey: 'nav.ai', href: '/#ai' },
    { labelKey: 'nav.philosophy', href: '/#philosophy' },
    { labelKey: 'nav.live', href: '/#live' },
  ] as const,
} as const;

export type SiteConfig = typeof siteConfig;
