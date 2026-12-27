'use client';

import Link from 'next/link';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useI18n } from '@/i18n/client';
import type { Locale } from '@/i18n/config';
import {
  CONSENT_COOKIE,
  CONSENT_DAYS,
  type Consent,
  encodeConsent,
  essentialOnly,
  readConsent,
} from '@/lib/consent';

const en = {
  title: 'Cookie preferences',
  description:
    'Essential storage keeps the site working. With your permission we also measure visits. You can change your choices in the footer.',
  policy: 'Cookie policy',
  accept: 'Accept all',
  refuse: 'Reject all',
  manage: 'Customize',
  save: 'Save preferences',
  essential: 'Essential — sign-in, security, language, theme and these choices.',
  analytics: 'Analytics — count page views and referring sites.',
  marketing: 'Marketing — measure campaigns. No advertising trackers are installed by default.',
  privacySignal: 'Your browser’s privacy signal blocks optional tracking.',
  unavailable: 'Preferences could not be saved. Optional tracking is off in this tab.',
};

const copy: Record<Locale, typeof en> = {
  en,
  fr: {
    title: 'Préférences de cookies',
    description:
      'Le stockage essentiel permet au site de fonctionner. Avec votre accord, nous mesurons aussi les visites. Vous pouvez modifier vos choix en pied de page.',
    policy: 'Politique de cookies',
    accept: 'Tout accepter',
    refuse: 'Tout refuser',
    manage: 'Personnaliser',
    save: 'Enregistrer mes choix',
    essential: 'Essentiels — connexion, sécurité, langue, thème et mémorisation de vos choix.',
    analytics: 'Mesure d’audience — compter les pages vues et les sites référents.',
    marketing:
      'Marketing — mesurer les campagnes. Aucun traceur publicitaire n’est installé par défaut.',
    privacySignal:
      'Le signal de confidentialité de votre navigateur bloque les traceurs facultatifs.',
    unavailable:
      'Impossible d’enregistrer vos choix. Les traceurs facultatifs sont désactivés dans cet onglet.',
  },
};

const Preferences = createContext({ allowed: essentialOnly, open: () => {} });

export function CookiePreferences() {
  const { locale } = useI18n();
  const { open } = useContext(Preferences);
  return (
    <button
      type="button"
      className="cursor-pointer underline underline-offset-4 hover:text-foreground"
      onClick={open}
    >
      {copy[locale].title}
    </button>
  );
}

/** Mount optional client integrations only after permission and unmount them on withdrawal. */
export function ConsentGate({
  category,
  children,
}: {
  category: keyof Consent;
  children: ReactNode;
}) {
  const { allowed } = useContext(Preferences);
  return allowed[category] ? children : null;
}

export function CookieConsent({
  analyticsEnabled,
  children,
}: {
  analyticsEnabled: boolean;
  children: ReactNode;
}) {
  const { locale } = useI18n();
  const t = copy[locale];
  // undefined during SSR / hydration, null when a choice is still needed.
  const [saved, setSaved] = useState<Consent | null>();
  const [open, setOpen] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    function refresh() {
      setBlocked(
        navigator.doNotTrack === '1' ||
          ('globalPrivacyControl' in navigator && navigator.globalPrivacyControl === true),
      );
      try {
        setSaved(readConsent(document.cookie));
      } catch {
        setSaved(essentialOnly);
      }
    }
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);

  function save(choice: Consent) {
    const value = encodeConsent(blocked ? essentialOnly : choice);
    try {
      const secure = location.protocol === 'https:' ? '; Secure' : '';
      // biome-ignore lint/suspicious/noDocumentCookie: fixed version and two bits; support browsers without Cookie Store.
      document.cookie = `${CONSENT_COOKIE}=${value}; Path=/; SameSite=Lax; Max-Age=${CONSENT_DAYS * 86400}${secure}`;
      const current = readConsent(document.cookie);
      if (!current || encodeConsent(current) !== value) throw new Error('Cookie unavailable');
      setSaved(current);
      setError(false);
      setOpen(false);
    } catch {
      setSaved(essentialOnly);
      setError(true);
    }
  }

  const allowed =
    !saved || blocked || error
      ? essentialOnly
      : {
          analytics: analyticsEnabled && saved.analytics,
          marketing: saved.marketing,
        };
  const actions = (
    <>
      <Button type="button" variant="outline" onClick={() => save(essentialOnly)}>
        {t.refuse}
      </Button>
      {!blocked && (
        <Button
          type="button"
          variant="outline"
          onClick={() => save({ analytics: analyticsEnabled, marketing: true })}
        >
          {t.accept}
        </Button>
      )}
    </>
  );

  return (
    <Preferences.Provider value={{ allowed, open: () => setOpen(true) }}>
      {children}
      {analyticsEnabled && (saved === null || error) && !open && (
        <aside aria-label={t.title} className="shrink-0 border-t bg-muted/50 px-6 py-3 text-sm">
          <p className="font-heading font-semibold">{t.title}</p>
          <p className="mt-1 text-muted-foreground">
            {blocked ? t.privacySignal : t.description}{' '}
            <Link href="/cookies" className="underline underline-offset-4">
              {t.policy}
            </Link>
          </p>
          {error && <p role="alert">{t.unavailable}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {actions}
            <Button type="button" variant="ghost" onClick={() => setOpen(true)}>
              {t.manage}
            </Button>
          </div>
        </aside>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>{t.title}</DialogTitle>
            <DialogDescription>{blocked ? t.privacySignal : t.description}</DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-4 text-sm"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              save({
                analytics: analyticsEnabled && data.has('analytics'),
                marketing: data.has('marketing'),
              });
            }}
          >
            <label className="flex items-start gap-3">
              <input type="checkbox" checked disabled className="mt-1" />
              {t.essential}
            </label>
            {(['analytics', 'marketing'] as const).map((category) =>
              category === 'analytics' && !analyticsEnabled ? null : (
                <label key={category} className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    name={category}
                    defaultChecked={allowed[category]}
                    disabled={blocked}
                    className="mt-1"
                  />
                  {t[category]}
                </label>
              ),
            )}
            {error && <p role="alert">{t.unavailable}</p>}
            <div className="flex flex-wrap gap-2">
              {actions}
              <Button type="submit">{t.save}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </Preferences.Provider>
  );
}
