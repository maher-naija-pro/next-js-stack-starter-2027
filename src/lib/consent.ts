export const CONSENT_COOKIE = 'app-consent';
export const CONSENT_DAYS = 180;

// Bump the version when the purposes change so previous choices no longer grant access.
const version = 'v1';
export type Consent = { analytics: boolean; marketing: boolean };
export const essentialOnly: Consent = { analytics: false, marketing: false };

export function encodeConsent({ analytics, marketing }: Consent) {
  return `${version}.${Number(analytics)}${Number(marketing)}`;
}

/** Shared by the browser and /api/track. Missing, ambiguous or stale values grant nothing. */
export function readConsent(cookies: string | null): Consent | null {
  const prefix = `${CONSENT_COOKIE}=`;
  const matches = cookies
    ?.split(';')
    .map((part) => part.trim())
    .filter((part) => part.startsWith(prefix));
  if (matches?.length !== 1) return null;
  const value = matches[0].slice(prefix.length);
  const flags = value.slice(version.length + 1);
  if (!value.startsWith(`${version}.`) || !/^[01]{2}$/.test(flags)) return null;
  return { analytics: flags[0] === '1', marketing: flags[1] === '1' };
}
