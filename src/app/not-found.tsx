import { ArrowLeft, FileQuestion } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { getServerMessages } from '@/i18n/server';

export default async function NotFound() {
  const { messages } = await getServerMessages();

  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <span className="grid size-12 place-items-center rounded-2xl border border-border bg-muted/50 text-muted-foreground">
        <FileQuestion className="size-6" />
      </span>
      <p className="mt-4 font-mono text-xs font-medium tracking-widest text-muted-foreground uppercase">
        404
      </p>
      <h1 className="font-heading mt-2 text-3xl font-semibold tracking-tight">
        {messages.errors.notFoundTitle}
      </h1>
      <p className="mt-3 max-w-md text-sm text-muted-foreground">{messages.errors.notFoundDesc}</p>
      <Button asChild className="mt-6">
        <Link href="/">
          <ArrowLeft className="size-4" />
          {messages.common.backHome}
        </Link>
      </Button>
    </main>
  );
}
