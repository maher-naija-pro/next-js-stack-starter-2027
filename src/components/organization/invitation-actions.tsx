'use client';

import { useRouter } from 'next/navigation';

import { useOrganizationAction } from '@/components/organization/use-organization-action';
import { Button } from '@/components/ui/button';
import { format } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';

export function InvitationActions({
  invitationId,
  organization,
}: {
  invitationId: string;
  organization: string;
}) {
  const router = useRouter();
  const { messages } = useI18n();
  const t = messages.organization;
  const { run, isPending } = useOrganizationAction();

  return (
    <div className="flex gap-2">
      <Button
        disabled={isPending}
        onClick={() =>
          run(
            () => authClient.organization.acceptInvitation({ invitationId }),
            format(t.accepted, { organization }),
            () => router.push('/dashboard'),
          )
        }
      >
        {t.accept}
      </Button>
      <Button
        variant="outline"
        disabled={isPending}
        onClick={() =>
          run(
            () => authClient.organization.rejectInvitation({ invitationId }),
            t.declined,
            () => router.push('/dashboard'),
          )
        }
      >
        {t.decline}
      </Button>
    </div>
  );
}
