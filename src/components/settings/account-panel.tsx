'use client';

import { Download } from 'lucide-react';
import { useState } from 'react';

import { FormError, FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { translateError } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';

export function AccountPanel() {
  const { messages } = useI18n();
  const t = messages.settings;
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const handleDelete = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    const { error } = await authClient.deleteUser(password ? { password } : {});
    setPending(false);
    if (error) {
      setError(translateError(messages, error));
      return;
    }
    window.location.assign('/');
  };

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{t.exportTitle}</CardTitle>
          <CardDescription>{t.exportDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild size="sm" variant="outline">
            <a href="/api/account/export" download>
              <Download />
              {t.exportAction}
            </a>
          </Button>
        </CardContent>
      </Card>

      <Card className="ring-destructive/30">
        <CardHeader>
          <CardTitle>{t.deleteTitle}</CardTitle>
          <CardDescription>{t.deleteDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          <Dialog
            onOpenChange={() => {
              setPassword('');
              setError(null);
            }}
          >
            <DialogTrigger asChild>
              <Button size="sm" variant="destructive">
                {t.deleteAction}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t.deleteTitle}</DialogTitle>
                <DialogDescription>{t.deleteConfirm}</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleDelete} className="flex flex-col gap-4">
                <FormField
                  id="delete-password"
                  label={messages.auth.password}
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <FormError>{error}</FormError>
                <DialogFooter>
                  <Button type="submit" variant="destructive" disabled={pending}>
                    {t.deleteAction}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </CardContent>
      </Card>
    </div>
  );
}
