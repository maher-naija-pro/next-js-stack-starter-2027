'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { renderSVG } from 'uqr';

import { CopyButton } from '@/components/copy-button';
import { FormError, FormField } from '@/components/form-field';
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
  DialogTrigger,
} from '@/components/ui/dialog';
import { translateError } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';

type Step =
  | { name: 'password' }
  | { name: 'scan'; totpUri: string; backupCodes: string[] }
  | { name: 'backup'; backupCodes: string[] };

export function TwoFactorCard({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const { messages } = useI18n();
  const t = messages.security;
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>({ name: 'password' });
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next && step.name === 'backup') router.refresh();
    setStep({ name: 'password' });
    setValue('');
    setError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    const failure = await submitStep();
    setPending(false);
    if (failure) setError(translateError(messages, failure));
    else setValue('');
  };

  const submitStep = async (): Promise<{ code?: string; message?: string } | null> => {
    if (step.name === 'scan') {
      const { error } = await authClient.twoFactor.verifyTotp({ code: value.trim() });
      if (error) return error;
      toast.success(t.twoFactorEnabled);
      setStep({ name: 'backup', backupCodes: step.backupCodes });
      return null;
    }
    if (enabled) {
      const { error } = await authClient.twoFactor.disable({ password: value });
      if (error) return error;
      toast.success(t.twoFactorDisabled);
      handleOpenChange(false);
      router.refresh();
      return null;
    }
    const { data, error } = await authClient.twoFactor.enable({ password: value });
    if (error) return error;
    if ('totpURI' in data) {
      setStep({ name: 'scan', totpUri: data.totpURI, backupCodes: data.backupCodes });
    }
    return null;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.twoFactorTitle}</CardTitle>
        <CardDescription>{t.twoFactorDescription}</CardDescription>
        <CardAction>
          <Badge variant={enabled ? 'success' : 'outline'} data-testid="two-factor-status">
            {enabled ? t.enabled : t.disabled}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <Dialog open={open} onOpenChange={handleOpenChange}>
          <DialogTrigger asChild>
            <Button size="sm" variant={enabled ? 'destructive' : 'default'}>
              {enabled ? t.disable : t.enable}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{step.name === 'backup' ? t.backupTitle : t.twoFactorTitle}</DialogTitle>
              <DialogDescription>
                {step.name === 'password' && t.confirmPassword}
                {step.name === 'scan' && t.scan}
                {step.name === 'backup' && t.backupDescription}
              </DialogDescription>
            </DialogHeader>

            {step.name === 'backup' ? (
              <>
                <ul
                  className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-4 font-mono text-sm"
                  data-testid="backup-codes"
                >
                  {step.backupCodes.map((code) => (
                    <li key={code}>{code}</li>
                  ))}
                </ul>
                <div className="flex justify-end gap-2">
                  <CopyButton value={step.backupCodes.join('\n')} />
                  <Button size="sm" onClick={() => handleOpenChange(false)}>
                    {t.backupSaved}
                  </Button>
                </div>
              </>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                {step.name === 'scan' && <TotpQrCode uri={step.totpUri} />}
                {step.name === 'scan' ? (
                  <FormField
                    key="code"
                    id="totp-code"
                    label={messages.auth.code}
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    maxLength={6}
                    required
                  />
                ) : (
                  <FormField
                    key="password"
                    id="two-factor-password"
                    label={messages.auth.password}
                    type="password"
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    autoComplete="current-password"
                    required
                  />
                )}
                <FormError>{error}</FormError>
                <Button
                  type="submit"
                  disabled={pending}
                  variant={enabled && step.name === 'password' ? 'destructive' : 'default'}
                >
                  {step.name === 'scan' ? messages.auth.verify : enabled ? t.disable : t.enable}
                </Button>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

function TotpQrCode({ uri }: { uri: string }) {
  const { messages } = useI18n();
  const secret = new URL(uri).searchParams.get('secret') ?? '';
  return (
    <div className="flex flex-col items-center gap-3">
      <div
        role="img"
        aria-label="QR code"
        className="size-44 overflow-hidden rounded-lg bg-white p-2"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: SVG generated locally by uqr
        dangerouslySetInnerHTML={{ __html: renderSVG(uri) }}
      />
      <p className="text-center text-xs text-muted-foreground">
        {messages.security.manualKey}
        <br />
        <code className="font-mono break-all text-foreground" data-testid="totp-secret">
          {secret}
        </code>
      </p>
    </div>
  );
}
