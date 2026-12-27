'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { revokeSessionAction } from '@/app/(app)/settings/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { format, formatDate } from '@/i18n';
import { useI18n } from '@/i18n/client';

type SessionEntry = {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  expiresAt: Date;
  isCurrent: boolean;
};

export function SessionsPanel({ sessions }: { sessions: SessionEntry[] }) {
  const { locale, messages } = useI18n();
  const t = messages.settings;
  const [isPending, startTransition] = useTransition();

  const handleRevoke = (id: string) => {
    startTransition(async () => {
      const result = await revokeSessionAction({ id });
      if (!result.ok) toast.error(result.error);
      else toast.success(t.sessionRevoked);
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.sessionsTitle}</CardTitle>
        <CardDescription>{t.sessionsDescription}</CardDescription>
      </CardHeader>
      <CardContent>
        {sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.sessionsEmpty}</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {sessions.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-medium">
                      {entry.userAgent || t.unknownDevice}
                    </p>
                    {entry.isCurrent && <Badge variant="success">{t.current}</Badge>}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {format(t.sessionInfo, {
                      ip: entry.ipAddress || 'n/a',
                      date: formatDate(entry.expiresAt, locale),
                    })}
                  </p>
                </div>
                {!entry.isCurrent && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => handleRevoke(entry.id)}
                  >
                    {t.revoke}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
