import type { Prisma } from '@/generated/prisma/client';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';

export type AuditEntry = {
  action: string;
  actorId?: string | null;
  organizationId?: string | null;
  targetType?: string;
  targetId?: string;
  ipAddress?: string | null;
  metadata?: Prisma.InputJsonObject;
};

/** Records a sensitive operation. Never throws: auditing must not break the operation itself. */
export async function recordAudit(entry: AuditEntry): Promise<void> {
  try {
    await prisma.auditLog.create({ data: entry });
  } catch (error) {
    logger.error({ err: error, action: entry.action }, 'Could not write audit log');
  }
}
