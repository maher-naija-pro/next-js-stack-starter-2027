import { modules } from '@/config/modules';
import type { AuthSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/**
 * The workspace a request acts in: the user's personal space, or their active organization.
 * Items, files and billing all belong to a workspace.
 */
export type Workspace =
  | { type: 'personal'; userId: string }
  | {
      type: 'organization';
      userId: string;
      organizationId: string;
      organizationName: string;
      role: string;
      permissions?: string[];
    };

export async function getWorkspace(session: AuthSession): Promise<Workspace> {
  const userId = session.user.id;
  const organizationId = session.session.activeOrganizationId;
  if (modules.organization && organizationId) {
    // Membership is checked on every request: the session keeps its active organization after
    // the user has been removed from it.
    const member = await prisma.member.findFirst({
      where: { organizationId, userId },
      select: { role: true, accessRole: true, organization: { select: { name: true } } },
    });
    if (member) {
      return {
        type: 'organization',
        userId,
        organizationId,
        organizationName: member.organization.name,
        role: member.role,
        permissions: member.accessRole
          ? member.accessRole.organizationId === organizationId
            ? member.accessRole.permissions
            : []
          : undefined,
      };
    }
  }
  return { type: 'personal', userId };
}

/** Prisma filter limiting a query to the records of a workspace. */
export function workspaceWhere(workspace: Workspace) {
  return workspace.type === 'organization'
    ? { organizationId: workspace.organizationId }
    : { userId: workspace.userId, organizationId: null };
}

/** Ownership columns for a record created in a workspace. */
export function workspaceOwner(workspace: Workspace) {
  return {
    userId: workspace.userId,
    organizationId: workspace.type === 'organization' ? workspace.organizationId : null,
  };
}

/** Billing and organization settings are reserved to owners and admins of an organization. */
export function canManageWorkspace(workspace: Workspace): boolean {
  if (workspace.type === 'personal') return true;
  return workspace.role.split(',').some((role) => role === 'owner' || role === 'admin');
}
