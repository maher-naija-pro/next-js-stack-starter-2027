import { handleApiError } from '@/lib/api-error';
import { recordAudit } from '@/lib/audit';
import { requireApiSession } from '@/lib/auth-server';
import { prisma } from '@/lib/prisma';

/** GDPR data portability. Secrets (password hashes, tokens, 2FA keys) are never included. */
export async function GET() {
  try {
    const { user } = await requireApiSession();
    const data = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        image: true,
        role: true,
        twoFactorEnabled: true,
        createdAt: true,
        updatedAt: true,
        accounts: { select: { providerId: true, createdAt: true } },
        sessions: {
          select: { createdAt: true, expiresAt: true, ipAddress: true, userAgent: true },
        },
        passkeys: { select: { name: true, deviceType: true, createdAt: true } },
        members: {
          select: { role: true, createdAt: true, organization: { select: { name: true } } },
        },
        items: {
          where: { organizationId: null, deletedAt: null },
          select: {
            id: true,
            title: true,
            description: true,
            status: true,
            organizationId: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        storedFiles: {
          where: { organizationId: null, deletedAt: null },
          select: { id: true, name: true, mimeType: true, size: true, createdAt: true },
        },
        notifications: { select: { type: true, data: true, readAt: true, createdAt: true } },
        auditLogs: {
          select: { action: true, ipAddress: true, metadata: true, createdAt: true },
        },
        billingCustomer: {
          select: {
            stripeCustomerId: true,
            subscriptions: { select: { status: true, currentPeriodEnd: true, createdAt: true } },
          },
        },
      },
    });
    const apiKeys = await prisma.apikey.findMany({
      where: { referenceId: user.id },
      select: { name: true, start: true, createdAt: true, lastRequest: true },
    });

    await recordAudit({ action: 'account.data_exported', actorId: user.id });
    const body = JSON.stringify({ exportedAt: new Date(), ...data, apiKeys }, null, 2);
    return new Response(body, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="my-data.json"',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    return handleApiError(error, { path: '/api/account/export' });
  }
}
