'use client';

import { useState } from 'react';

import { FormError, FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { translateError } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';

/** Second sign-in step, shown when the account has two-factor authentication. */
export function TwoFactorForm({ onVerified }: { onVerified: () => void }) {
  const { messages } = useI18n();
  const t = messages.auth;
  const [useBackup, setUseBackup] = useState(false);
  const [code, setCode] = useState('');
  const [trustDevice, setTrustDevice] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    const { error } = useBackup
      ? await authClient.twoFactor.verifyBackupCode({ code: code.trim(), trustDevice })
      : await authClient.twoFactor.verifyTotp({ code: code.trim(), trustDevice });
    setPending(false);
    if (error) {
      setError(translateError(messages, error));
      return;
    }
    onVerified();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <h2 className="font-heading font-medium">{t.twoFactorTitle}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {useBackup ? t.backupPrompt : t.twoFactorPrompt}
        </p>
      </div>
      <FormField
        key={String(useBackup)}
        id="two-factor-code"
        label={useBackup ? t.backupCode : t.code}
        value={code}
        onChange={(event) => setCode(event.target.value)}
        autoComplete="one-time-code"
        inputMode={useBackup ? 'text' : 'numeric'}
        maxLength={useBackup ? 32 : 6}
        required
        autoFocus
      />
      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={trustDevice}
          onChange={(event) => setTrustDevice(event.target.checked)}
          className="size-4 accent-primary"
        />
        {t.trustDevice}
      </label>
      <FormError>{error}</FormError>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? t.verifying : t.verify}
      </Button>
      <Button
        type="button"
        variant="link"
        size="sm"
        onClick={() => {
          setUseBackup(!useBackup);
          setCode('');
          setError(null);
        }}
      >
        {useBackup ? t.useAuthenticator : t.useBackupCode}
      </Button>
    </form>
  );
}
