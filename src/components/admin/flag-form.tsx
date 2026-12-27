'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { saveFlagAction } from '@/app/(app)/admin/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/i18n/client';
import type { FlagKey } from '@/lib/flags';

export function FlagForm({
  flagKey,
  enabled: initialEnabled,
  rolloutPercent: initialPercent,
}: {
  flagKey: FlagKey;
  enabled: boolean;
  rolloutPercent: number;
}) {
  const { messages } = useI18n();
  const t = messages.admin;
  const [enabled, setEnabled] = useState(initialEnabled);
  const [percent, setPercent] = useState(initialPercent);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await saveFlagAction({ key: flagKey, enabled, rolloutPercent: percent });
      if (!result.ok) toast.error(result.error);
      else toast.success(t.flagSaved);
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-4 text-sm">
      <label className="flex cursor-pointer items-center gap-2">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => setEnabled(event.target.checked)}
          className="size-4 accent-primary"
        />
        {t.flagEnabled}
      </label>
      <label htmlFor={`rollout-${flagKey}`} className="flex items-center gap-2">
        {t.rollout}
        <Input
          id={`rollout-${flagKey}`}
          type="number"
          min={0}
          max={100}
          value={percent}
          onChange={(event) => setPercent(Number(event.target.value))}
          className="w-20"
        />
      </label>
      <Button type="submit" size="sm" variant="outline" disabled={isPending}>
        {messages.common.save}
      </Button>
    </form>
  );
}
