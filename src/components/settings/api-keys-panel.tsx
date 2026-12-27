'use client';

import { BookOpen, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { createApiKeyAction } from '@/app/(app)/settings/actions';
import { CopyButton } from '@/components/copy-button';
import { FormField } from '@/components/form-field';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { modules } from '@/config/modules';
import { format, formatDate, translateError } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';

type ApiKeyEntry = {
  id: string;
  name: string | null;
  start: string | null;
  canWrite: boolean;
  lastRequest: Date | null;
};

export function ApiKeysPanel({ apiKeys }: { apiKeys: ApiKeyEntry[] }) {
  const router = useRouter();
  const { locale, messages } = useI18n();
  const t = messages.apiKeys;
  const [name, setName] = useState('');
  const [access, setAccess] = useState<'read' | 'write'>('read');
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleCreate = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await createApiKeyAction({ name, access });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setCreatedKey(result.data.key);
      setName('');
    });
  };

  const handleRevoke = async (keyId: string) => {
    const { error } = await authClient.apiKey.delete({ keyId });
    if (error) {
      toast.error(translateError(messages, error));
      return;
    }
    toast.success(t.revoked);
    router.refresh();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.title}</CardTitle>
        <CardDescription>{t.description}</CardDescription>
        {modules.apiDocs && (
          <CardAction>
            <Button asChild size="sm" variant="ghost">
              <a href="/api-docs" target="_blank" rel="noreferrer">
                <BookOpen />
                {t.docs}
              </a>
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form onSubmit={handleCreate} className="flex flex-wrap items-end gap-3">
          <FormField
            id="api-key-name"
            label={t.name}
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={32}
            required
          />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="api-key-access">{t.access}</Label>
            <Select
              id="api-key-access"
              value={access}
              onChange={(event) => setAccess(event.target.value as 'read' | 'write')}
            >
              <option value="read">{t.readOnly}</option>
              <option value="write">{t.readWrite}</option>
            </Select>
          </div>
          <Button type="submit" disabled={isPending}>
            {t.create}
          </Button>
        </form>

        {apiKeys.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.empty}</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {apiKeys.map((apiKey) => (
              <li key={apiKey.id} className="flex items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <span className="truncate">{apiKey.name}</span>
                    <Badge variant="outline">{apiKey.canWrite ? t.readWrite : t.readOnly}</Badge>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    <code className="font-mono">{apiKey.start}…</code> ·{' '}
                    {format(t.lastUsed, {
                      date: apiKey.lastRequest
                        ? formatDate(apiKey.lastRequest, locale)
                        : messages.common.never,
                    })}
                  </p>
                </div>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={format(t.revoke, { name: apiKey.name ?? '' })}
                  onClick={() => handleRevoke(apiKey.id)}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}

        <Dialog open={createdKey !== null} onOpenChange={(open) => !open && setCreatedKey(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t.createdTitle}</DialogTitle>
              <DialogDescription>{t.createdDescription}</DialogDescription>
            </DialogHeader>
            <code
              data-testid="new-api-key"
              className="rounded-lg bg-muted p-3 font-mono text-xs break-all"
            >
              {createdKey}
            </code>
            <div className="flex justify-end">
              <CopyButton value={createdKey ?? ''} />
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
