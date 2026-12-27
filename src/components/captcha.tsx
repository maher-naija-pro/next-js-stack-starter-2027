'use client';

import type {} from 'altcha/types/react';
import { useEffect, useImperativeHandle, useRef } from 'react';

import { useI18n } from '@/i18n/client';

type AltchaWidget = HTMLElementTagNameMap['altcha-widget'];

export type CaptchaHandle = {
  /** Solves a fresh challenge. Returns null if the challenge could not be fetched or solved. */
  solve: () => Promise<string | null>;
};

/** The methods of the element only exist once it has finished loading. */
async function whenReady(element: AltchaWidget): Promise<void> {
  // Registers the <altcha-widget> custom element; browser-only.
  await import('altcha');
  if (typeof element.verify === 'function') return;
  await new Promise<void>((resolve) => {
    element.addEventListener('load', () => resolve(), { once: true });
  });
}

/**
 * Invisible ALTCHA proof-of-work: nothing to click, the browser solves the challenge while the
 * form is being submitted. The payload is checked on the server by `verifyCaptcha`.
 */
export function Captcha({ ref }: { ref: React.Ref<CaptchaHandle> }) {
  const { locale } = useI18n();
  const widget = useRef<AltchaWidget>(null);
  const ready = useRef<Promise<void>>(undefined);

  useEffect(() => {
    if (!widget.current) return;
    ready.current = whenReady(widget.current);
    // Reported by solve(), when the visitor submits the form.
    ready.current.catch(() => undefined);
  }, []);

  useImperativeHandle(ref, () => ({
    async solve() {
      try {
        await ready.current;
        // A solution can only be used once: always start over.
        widget.current?.reset();
        return (await widget.current?.verify())?.payload ?? null;
      } catch (error) {
        console.error(error);
        return null;
      }
    },
  }));

  return (
    <altcha-widget
      ref={widget}
      challenge="/api/altcha"
      display="invisible"
      language={locale}
      configuration={JSON.stringify({ minDuration: 0, humanInteractionSignature: false })}
      suppressHydrationWarning
    />
  );
}
