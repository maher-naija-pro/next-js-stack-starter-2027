'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { isRouteEnabled } from '@/config/modules';
import { useI18n } from '@/i18n/client';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/admin', label: 'navUsers' },
  { href: '/admin/analytics', label: 'navAnalytics' },
  { href: '/admin/audit', label: 'navAudit' },
  { href: '/admin/errors', label: 'navErrors' },
  { href: '/admin/support', label: 'navSupport' },
  { href: '/admin/operations', label: 'navOperations' },
  { href: '/admin/flags', label: 'navFlags' },
] as const;

export function AdminNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const { messages } = useI18n();

  return (
    <nav
      aria-label={messages.admin.title}
      className="flex gap-1 overflow-x-auto border-b border-border"
    >
      {LINKS.filter(
        (link) => isRouteEnabled(link.href) && (isAdmin || link.href === '/admin/support'),
      ).map(({ href, label }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              '-mb-px border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors',
              active
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {messages.admin[label]}
          </Link>
        );
      })}
    </nav>
  );
}
