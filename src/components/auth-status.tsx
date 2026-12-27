'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n/client';
import { authClient, useSession } from '@/lib/auth-client';

export function AuthStatus() {
  const router = useRouter();
  const { messages } = useI18n();
  const { data: session, isPending } = useSession();
  const [loading, setLoading] = useState(false);

  if (isPending)
    return <p className="text-sm text-muted-foreground">{messages.status.loadingSession}</p>;

  if (session) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <p className="text-sm" data-testid="auth-status">
            {messages.status.signedInAs} <span className="font-medium">{session.user.email}</span>
          </p>
          {session.user.role && <Badge variant="secondary">{session.user.role}</Badge>}
        </div>
        <div className="flex items-center gap-2">
          <Button asChild size="sm">
            <Link href="/dashboard">{messages.common.dashboard}</Link>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              setLoading(true);
              await authClient.signOut();
              toast.success(messages.common.signedOut);
              setLoading(false);
              router.refresh();
            }}
            disabled={loading}
          >
            {messages.common.signOut}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground" data-testid="auth-status">
        {messages.status.notSignedIn}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild size="sm">
          <Link href="/login">{messages.common.signIn}</Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link href="/register">{messages.auth.createAccount}</Link>
        </Button>
      </div>
    </div>
  );
}
