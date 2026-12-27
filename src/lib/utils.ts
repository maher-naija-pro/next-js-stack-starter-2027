import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Only same-site paths: `//evil.com` and `/\\evil.com` would leave the application. */
export function getSafeRedirect(path: string | undefined, fallback = '/dashboard'): string {
  return path && /^\/(?![/\\])/.test(path) ? path : fallback;
}
