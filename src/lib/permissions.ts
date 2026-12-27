import { AppError } from '@/lib/api-error';
import type { Workspace } from '@/lib/workspace';

export const permissions = [
  'items:read',
  'items:create',
  'items:update',
  'items:delete',
  'items:export',
  'files:read',
  'files:create',
  'files:update',
  'files:delete',
  'files:export',
  'billing:read',
  'billing:manage',
] as const;
type Permission = (typeof permissions)[number];

export function can(workspace: Workspace, permission: Permission) {
  if (workspace.type === 'personal') return true;
  const roles = workspace.role.split(',');
  if (roles.includes('owner') || roles.includes('admin')) return true;
  if (workspace.permissions) return workspace.permissions.includes(permission);
  // Unassigned members retain the starter's collaborative permissions, but never spend money.
  return roles.includes('member') && permission !== 'billing:manage';
}

export function requirePermission(workspace: Workspace, permission: Permission) {
  if (!can(workspace, permission)) throw new AppError('Forbidden', 403, 'FORBIDDEN');
}
