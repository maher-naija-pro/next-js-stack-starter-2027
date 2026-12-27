'use client';

import { AlertTriangle, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { format } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { reportClientError } from '@/lib/report-client-error';

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  const { messages } = useI18n();

  useEffect(() => {
    reportClientError(error);
  }, [error]);

  const digest =
    error instanceof Error && 'digest' in error && typeof error.digest === 'string'
      ? error.digest
      : undefined;

  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <span className="grid size-12 place-items-center rounded-2xl border border-destructive/30 bg-destructive/10 text-destructive">
        <AlertTriangle className="size-6" />
      </span>
      <h1 className="font-heading mt-4 text-3xl font-semibold tracking-tight">
        {messages.errors.genericTitle}
      </h1>
      <p className="mt-3 max-w-md text-sm text-muted-foreground">{messages.errors.genericDesc}</p>
      {digest && (
        <p className="mt-2 font-mono text-xs text-muted-foreground">
          {format(messages.errors.reference, { digest })}
        </p>
      )}
      <div className="mt-6 flex items-center gap-3">
        <Button onClick={() => retry()}>
          <RotateCcw className="size-4" />
          {messages.common.tryAgain}
        </Button>
        <Button asChild variant="outline">
          <Link href="/">{messages.common.backHome}</Link>
        </Button>
      </div>
    </main>
  );
}
