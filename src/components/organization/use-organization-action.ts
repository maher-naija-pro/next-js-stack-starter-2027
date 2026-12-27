'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { translateError } from '@/i18n';
import { useI18n } from '@/i18n/client';

type AuthResult = { error: { code?: string; message?: string } | null };

/** Runs an `authClient.organization.*` call, reports the outcome and refreshes the page data. */
export function useOrganizationAction() {
  const router = useRouter();
  const { messages } = useI18n();
  const [isPending, startTransition] = useTransition();

  const run = (action: () => Promise<AuthResult>, success: string, onSuccess?: () => void) => {
    startTransition(async () => {
      const { error } = await action();
      if (error) {
        toast.error(translateError(messages, error));
        return;
      }
      toast.success(success);
      onSuccess?.();
      router.refresh();
    });
  };

  return { run, isPending };
}
