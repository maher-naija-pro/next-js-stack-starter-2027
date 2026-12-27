'use client';

import { KeyRound, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { format, formatDate, translateError } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';

type PasskeyEntry = { id: string; name: string | null; createdAt: Date | null };

export function PasskeysCard({ passkeys }: { passkeys: PasskeyEntry[] }) {
  const router = useRouter();
  const { locale, messages } = useI18n();
  const t = messages.security;
  const [name, setName] = useState('');
  const [pending, setPending] = useState(false);

  const handleAdd = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    const { error } = await authClient.passkey.addPasskey({ name: name.trim() || undefined });
    setPending(false);
    if (error) {
      toast.error(translateError(messages, error));
      return;
    }
    toast.success(t.passkeyAdded);
    setName('');
    router.refresh();
  };

  const handleRemove = async (id: string) => {
    const { error } = await authClient.passkey.deletePasskey({ id });
    if (error) {
      toast.error(translateError(messages, error));
      return;
    }
    toast.success(t.passkeyRemoved);
    router.refresh();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.passkeysTitle}</CardTitle>
        <CardDescription>{t.passkeysDescription}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {passkeys.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.passkeysEmpty}</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {passkeys.map((passkey) => (
              <li key={passkey.id} className="flex items-center gap-3 px-3 py-2">
                <KeyRound className="size-4 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{passkey.name ?? 'Passkey'}</p>
                  {passkey.createdAt && (
                    <p className="text-xs text-muted-foreground">
                      {format(t.passkeyAddedAt, { date: formatDate(passkey.createdAt, locale) })}
                    </p>
                  )}
                </div>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`${messages.common.delete} ${passkey.name ?? 'Passkey'}`}
                  onClick={() => handleRemove(passkey.id)}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={handleAdd} className="flex max-w-md gap-2">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t.passkeyName}
            aria-label={t.passkeyName}
            maxLength={50}
          />
          <Button type="submit" variant="outline" disabled={pending}>
            {t.passkeyAdd}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
