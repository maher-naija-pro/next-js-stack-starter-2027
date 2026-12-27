'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { translateError } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';

export function ResendVerificationButton({ email }: { email: string }) {
  const { messages } = useI18n();
  const [pending, setPending] = useState(false);

  const handleClick = async () => {
    setPending(true);
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: '/dashboard' });
    setPending(false);
    if (error) toast.error(translateError(messages, error));
    else toast.success(messages.auth.verificationSent);
  };

  return (
    <Button variant="outline" size="sm" disabled={pending} onClick={handleClick}>
      {messages.auth.resendVerification}
    </Button>
  );
}
