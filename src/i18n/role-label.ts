import type { Messages } from '@/i18n';

/** Platform role of a user, as opposed to their role in an organization. */
export function roleLabel(messages: Messages, role: string | null | undefined): string {
  if (role === 'admin') return messages.admin.roleAdmin;
  if (role === 'support') return messages.admin.roleSupport;
  return messages.admin.roleUser;
}
