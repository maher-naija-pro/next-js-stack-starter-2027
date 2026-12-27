import { Layers } from 'lucide-react';
import Link from 'next/link';

import { ImpersonationBanner, VerifyEmailBanner } from '@/components/app-shell/banners';
import { MobileNav } from '@/components/app-shell/mobile-nav';
import { NotificationBell } from '@/components/app-shell/notification-bell';
import { SearchDialog } from '@/components/app-shell/search-dialog';
import { SidebarNav } from '@/components/app-shell/sidebar-nav';
import { UserMenu } from '@/components/app-shell/user-menu';
import { WorkspaceSwitcher } from '@/components/app-shell/workspace-switcher';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import { modules } from '@/config/modules';
import { siteConfig } from '@/config/site';
import { isAdmin, requireAuth } from '@/lib/auth-server';
import { globalSearchFlag } from '@/lib/flags';
import { can } from '@/lib/permissions';
import { prisma } from '@/lib/prisma';
import { getWorkspace } from '@/lib/workspace';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAuth('/dashboard');
  const adminUser = isAdmin(session.user);
  const [workspace, organizations, searchEnabled] = await Promise.all([
    getWorkspace(session),
    modules.organization
      ? prisma.organization.findMany({
          where: { members: { some: { userId: session.user.id } } },
          orderBy: { name: 'asc' },
          select: { id: true, name: true },
        })
      : [],
    globalSearchFlag(),
  ]);

  return (
    <div className="flex min-h-full flex-1 bg-muted/20">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-background md:flex">
        <div className="flex h-14 items-center border-b border-border px-5">
          <Link
            href="/"
            className="font-heading flex items-center gap-2 font-semibold tracking-tight"
          >
            <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground">
              <Layers className="size-4" />
            </span>
            <span>{siteConfig.name}</span>
          </Link>
        </div>
        <div className="flex-1 p-3">
          <SidebarNav isAdmin={adminUser} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {session.session.impersonatedBy && <ImpersonationBanner name={session.user.name} />}
        {!session.user.emailVerified && <VerifyEmailBanner email={session.user.email} />}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-border bg-background/80 px-4 backdrop-blur md:px-6">
          <div className="flex items-center gap-2">
            <MobileNav isAdmin={adminUser} />
            {modules.organization && (
              <WorkspaceSwitcher
                organizations={organizations}
                activeId={workspace.type === 'organization' ? workspace.organizationId : null}
              />
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {searchEnabled && (
              <SearchDialog
                canCreate={can(workspace, 'items:create')}
                isAdmin={adminUser}
                scope={`${session.user.id}:${workspace.type === 'organization' ? workspace.organizationId : 'personal'}`}
              />
            )}
            <NotificationBell />
            <LocaleSwitcher />
            <ThemeToggle />
            <UserMenu user={session.user} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
