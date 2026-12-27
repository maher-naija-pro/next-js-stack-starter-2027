import { APIError } from 'better-auth/api';

import { cancelSubscriptions } from '@/lib/billing';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { deleteObject } from '@/lib/storage';

async function deleteStoredObjects(keys: string[]) {
  for (const key of keys) {
    await deleteObject(key).catch((error) =>
      logger.error({ err: error, key }, 'Could not delete stored file'),
    );
  }
}

/** Runs before an organization is deleted; the database cascade removes everything else. */
export async function prepareOrganizationDeletion(organizationId: string): Promise<void> {
  await cancelSubscriptions({ organizationId });
  const files = await prisma.storedFile.findMany({
    where: { organizationId },
    select: { key: true },
  });
  await prisma.storedFile.deleteMany({ where: { organizationId } });
  await deleteStoredObjects(files.map((file) => file.key));
}

/**
 * Runs before any user deletion, whether by the user or by an administrator.
 * Personal data goes away; what the user created in a shared organization stays there,
 * without its author.
 */
export async function prepareUserDeletion(userId: string): Promise<void> {
  const memberships = await prisma.member.findMany({
    where: { userId },
    include: {
      organization: {
        select: { id: true, name: true, members: { select: { userId: true, role: true } } },
      },
    },
  });

  const soleMember: string[] = [];
  for (const { organization } of memberships) {
    const others = organization.members.filter((member) => member.userId !== userId);
    if (others.length === 0) {
      soleMember.push(organization.id);
    } else if (!others.some((member) => member.role.split(',').includes('owner'))) {
      throw new APIError('BAD_REQUEST', {
        code: 'SOLE_ORGANIZATION_OWNER',
        message: `"${organization.name}" has no other owner. Transfer its ownership or delete it first.`,
      });
    }
  }

  await cancelSubscriptions({ userId });
  for (const organizationId of soleMember) {
    await prepareOrganizationDeletion(organizationId);
    await prisma.organization.delete({ where: { id: organizationId } });
  }

  const personal = { userId, organizationId: null };
  const files = await prisma.storedFile.findMany({ where: personal, select: { key: true } });
  await prisma.$transaction([
    prisma.item.deleteMany({ where: personal }),
    prisma.storedFile.deleteMany({ where: personal }),
    // Better Auth's API keys have no foreign key to their owner.
    prisma.apikey.deleteMany({ where: { referenceId: userId } }),
  ]);
  await deleteStoredObjects(files.map((file) => file.key));
}
