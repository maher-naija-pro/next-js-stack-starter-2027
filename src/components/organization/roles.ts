import type { Messages } from '@/i18n';

export const MEMBER_ROLES = ['member', 'admin', 'owner'] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

export function getRoleLabel(messages: Messages, role: string | null): string {
  const t = messages.organization;
  if (role?.includes('owner')) return t.roleOwner;
  if (role?.includes('admin')) return t.roleAdmin;
  return t.roleMember;
}
