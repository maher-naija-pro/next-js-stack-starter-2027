import type { Metadata } from 'next';

import { AccessRoles } from '@/components/organization/access-roles';
import { CreateOrganizationCard } from '@/components/organization/create-organization-card';
import { DangerCard } from '@/components/organization/danger-card';
import { InvitationsCard } from '@/components/organization/invitations-card';
import { MembersCard } from '@/components/organization/members-card';
import { TeamsCard } from '@/components/organization/teams-card';
import { PageHeader } from '@/components/page-header';
import { getServerMessages } from '@/i18n/server';
import { requireAuth } from '@/lib/auth-server';
import { prisma } from '@/lib/prisma';
import { canManageWorkspace, getWorkspace } from '@/lib/workspace';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return { title: messages.common.organization };
}

export default async function OrganizationPage() {
  const session = await requireAuth('/organization');
  const [workspace, { messages }] = await Promise.all([getWorkspace(session), getServerMessages()]);
  const t = messages.organization;

  if (workspace.type === 'personal') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={messages.common.organization} description={t.none} />
        <CreateOrganizationCard hint={t.noneHint} />
      </div>
    );
  }

  const canManage = canManageWorkspace(workspace);
  const organization = await prisma.organization.findUniqueOrThrow({
    where: { id: workspace.organizationId },
    include: {
      members: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          role: true,
          user: { select: { id: true, name: true, email: true, image: true } },
        },
      },
      invitations: {
        where: { status: 'pending', expiresAt: { gt: new Date() } },
        orderBy: { createdAt: 'desc' },
        select: { id: true, email: true, role: true, expiresAt: true },
      },
      teams: {
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          teammembers: { select: { userId: true } },
        },
      },
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={organization.name} description={t.subtitle} />
      <MembersCard
        members={organization.members}
        currentUserId={session.user.id}
        canManage={canManage}
        isOwner={workspace.role.split(',').includes('owner')}
      />
      {canManage && <InvitationsCard invitations={organization.invitations} />}
      <TeamsCard
        teams={organization.teams.map((team) => ({
          id: team.id,
          name: team.name,
          memberIds: team.teammembers.map((member) => member.userId),
        }))}
        members={organization.members.map((member) => member.user)}
        canManage={canManage}
      />
      {canManage && <AccessRoles organizationId={organization.id} />}
      <DangerCard
        organization={{ id: organization.id, name: organization.name }}
        canDelete={workspace.role.split(',').includes('owner')}
      />
    </div>
  );
}
