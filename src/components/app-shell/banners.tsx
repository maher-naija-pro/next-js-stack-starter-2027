'use client';

import { MailWarning, UserCog } from 'lucide-react';
import { toast } from 'sonner';

import { ResendVerificationButton } from '@/components/auth/resend-verification-button';
import { Button } from '@/components/ui/button';
import { format, translateError } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';

function Banner({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-center gap-3 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm"
    >
      {children}
    </div>
  );
}

export function VerifyEmailBanner({ email }: { email: string }) {
  const { messages } = useI18n();
  return (
    <Banner>
      <MailWarning className="size-4" />
      {messages.auth.verifyBanner}
      <ResendVerificationButton email={email} />
    </Banner>
  );
}

export function ImpersonationBanner({ name }: { name: string }) {
  const { messages } = useI18n();

  const handleStop = async () => {
    const { error } = await authClient.admin.stopImpersonating();
    if (error) {
      toast.error(translateError(messages, error));
      return;
    }
    // Full reload: every cached query belongs to the other user.
    window.location.assign('/admin');
  };

  return (
    <Banner>
      <UserCog className="size-4" />
      {format(messages.admin.impersonating, { name })}
      <Button size="sm" variant="outline" onClick={handleStop}>
        {messages.admin.stopImpersonating}
      </Button>
    </Banner>
  );
}
