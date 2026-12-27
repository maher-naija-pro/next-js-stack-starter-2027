'use client';

import { useEffect } from 'react';

import { getMessages } from '@/i18n';
import { reportClientError } from '@/lib/report-client-error';

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  // The root layout failed, and the i18n provider with it: use the browser's language.
  const locale =
    typeof navigator !== 'undefined' && navigator.language.startsWith('fr') ? 'fr' : 'en';
  const { common, errors } = getMessages(locale);

  useEffect(() => {
    reportClientError(error);
  }, [error]);

  return (
    <html lang={locale}>
      <body className="flex min-h-screen flex-col items-center justify-center bg-neutral-950 px-6 text-center font-sans text-neutral-100">
        <title>{errors.genericTitle}</title>
        <h1 className="text-2xl font-semibold">{errors.genericTitle}</h1>
        <p className="mt-2 max-w-md text-sm text-neutral-400">{errors.genericDesc}</p>
        <button
          type="button"
          onClick={() => retry()}
          className="mt-6 rounded-lg bg-white px-4 py-2 text-sm font-medium text-neutral-950 hover:bg-neutral-200"
        >
          {common.tryAgain}
        </button>
      </body>
    </html>
  );
}
