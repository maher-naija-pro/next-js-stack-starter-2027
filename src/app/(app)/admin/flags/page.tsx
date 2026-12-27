import type { Metadata } from 'next';

import { FlagForm } from '@/components/admin/flag-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getServerMessages } from '@/i18n/server';
import { requireRole } from '@/lib/auth-server';
import { FLAG_DEFINITIONS, FLAG_KEYS } from '@/lib/flags';
import { prisma } from '@/lib/prisma';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return { title: messages.admin.navFlags };
}

export default async function FlagsPage() {
  await requireRole('admin', '/dashboard');
  const [{ messages }, rows] = await Promise.all([
    getServerMessages(),
    prisma.featureFlag.findMany(),
  ]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{messages.admin.navFlags}</CardTitle>
        <CardDescription>{messages.admin.flagsDescription}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border">
          {FLAG_KEYS.map((key) => {
            const row = rows.find((candidate) => candidate.key === key);
            const { description, defaultValue } = FLAG_DEFINITIONS[key];
            return (
              <li key={key} className="flex flex-wrap items-center justify-between gap-4 py-3">
                <div>
                  <code className="font-mono text-sm font-medium">{key}</code>
                  <p className="text-xs text-muted-foreground">{description}</p>
                </div>
                <FlagForm
                  flagKey={key}
                  enabled={row?.enabled ?? defaultValue}
                  rolloutPercent={row?.rolloutPercent ?? 100}
                />
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
