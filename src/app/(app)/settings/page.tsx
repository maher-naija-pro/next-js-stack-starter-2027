import type { Metadata } from 'next';
import { headers } from 'next/headers';

import { PageHeader } from '@/components/page-header';
import { AccountPanel } from '@/components/settings/account-panel';
import { ApiKeysPanel } from '@/components/settings/api-keys-panel';
import { NotificationSettings } from '@/components/settings/notification-settings';
import { PasskeysCard } from '@/components/settings/passkeys-card';
import { PasswordCard } from '@/components/settings/password-card';
import { ProfilePanel } from '@/components/settings/profile-panel';
import { SessionsPanel } from '@/components/settings/sessions-panel';
import { TwoFactorCard } from '@/components/settings/two-factor-card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getServerMessages } from '@/i18n/server';
import { auth } from '@/lib/auth';
import { requireAuth } from '@/lib/auth-server';
import { prisma } from '@/lib/prisma';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return { title: messages.settings.title };
}

export default async function SettingsPage() {
  const session = await requireAuth('/settings');
  const userId = session.user.id;
  const [{ messages }, sessions, passkeys, apiKeys, passwordAccounts] = await Promise.all([
    getServerMessages(),
    auth.api.listSessions({ headers: await headers() }),
    prisma.passkey.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, createdAt: true },
    }),
    prisma.apikey.findMany({
      where: { referenceId: userId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, start: true, permissions: true, lastRequest: true },
    }),
    prisma.account.count({ where: { userId, providerId: 'credential' } }),
  ]);
  const t = messages.settings;
  const hasPassword = passwordAccounts > 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.subtitle} />
      <Tabs defaultValue="profile">
        <div className="overflow-x-auto">
          <TabsList>
            <TabsTrigger value="profile">{t.tabProfile}</TabsTrigger>
            <TabsTrigger value="notifications">{messages.notifications.title}</TabsTrigger>
            <TabsTrigger value="security">{t.tabSecurity}</TabsTrigger>
            <TabsTrigger value="sessions">{t.tabSessions}</TabsTrigger>
            <TabsTrigger value="api-keys">{t.tabApiKeys}</TabsTrigger>
            <TabsTrigger value="account">{t.tabAccount}</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="notifications">
          <NotificationSettings userId={userId} />
        </TabsContent>
        <TabsContent value="profile">
          <ProfilePanel
            user={{
              name: session.user.name,
              email: session.user.email,
              image: session.user.image ?? null,
            }}
          />
        </TabsContent>
        <TabsContent value="security" className="flex flex-col gap-4">
          {hasPassword && <PasswordCard />}
          {hasPassword && <TwoFactorCard enabled={Boolean(session.user.twoFactorEnabled)} />}
          <PasskeysCard passkeys={passkeys} />
        </TabsContent>
        <TabsContent value="sessions">
          <SessionsPanel
            sessions={sessions.map((entry) => ({
              id: entry.id,
              userAgent: entry.userAgent ?? null,
              ipAddress: entry.ipAddress ?? null,
              expiresAt: entry.expiresAt,
              isCurrent: entry.id === session.session.id,
            }))}
          />
        </TabsContent>
        <TabsContent value="api-keys">
          <ApiKeysPanel
            apiKeys={apiKeys.map(({ permissions, ...apiKey }) => ({
              ...apiKey,
              canWrite: permissions?.includes('write') ?? false,
            }))}
          />
        </TabsContent>
        <TabsContent value="account">
          <AccountPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
