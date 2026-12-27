'use client';

import {
  Building2,
  CreditCard,
  FileText,
  History,
  LayoutDashboard,
  LifeBuoy,
  Settings,
  Shield,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { isRouteEnabled } from '@/config/modules';
import { useI18n } from '@/i18n/client';
import { cn } from '@/lib/utils';

export const NAV_ITEMS = [
  { href: '/dashboard', label: 'dashboard', icon: LayoutDashboard },
  { href: '/history', label: 'history', icon: History },
  { href: '/support', label: 'support', icon: LifeBuoy },
  { href: '/files', label: 'files', icon: FileText },
  { href: '/organization', label: 'organization', icon: Building2 },
  { href: '/billing', label: 'billing', icon: CreditCard },
  { href: '/settings', label: 'settings', icon: Settings },
  { href: '/admin', label: 'admin', icon: Shield, adminOnly: true },
] as const;

export function SidebarNav({ isAdmin, onNavigate }: { isAdmin: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { messages } = useI18n();

  return (
    <nav className="flex flex-col gap-1" aria-label={messages.common.navigation}>
      {NAV_ITEMS.filter(
        (item) => isRouteEnabled(item.href) && (isAdmin || !('adminOnly' in item)),
      ).map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              active
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <Icon className="size-4" />
            <span>{messages.common[item.label]}</span>
          </Link>
        );
      })}
    </nav>
  );
}
