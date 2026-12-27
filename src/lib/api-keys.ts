/** Permissions stored on an API key and checked by the public API (src/lib/api-v1.ts). */
export const API_KEY_PERMISSIONS: Record<'read' | 'write', Record<string, string[]>> = {
  read: { items: ['read'] },
  write: { items: ['read', 'write'] },
};
