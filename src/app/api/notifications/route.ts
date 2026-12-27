import { z } from 'zod';

import { apiOk, handleApiError } from '@/lib/api-error';
import { requireApiSession } from '@/lib/auth-server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const { user } = await requireApiSession();
    const [notifications, unread] = await prisma.$transaction([
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: { id: true, type: true, data: true, href: true, readAt: true, createdAt: true },
      }),
      prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    ]);
    return apiOk({ notifications, unread });
  } catch (error) {
    return handleApiError(error, { path: '/api/notifications' });
  }
}

const markReadSchema = z.object({ id: z.uuid().optional() });

/** Marks one notification as read, or all of them when no id is given. */
export async function PATCH(request: Request) {
  try {
    const { user } = await requireApiSession();
    const { id } = markReadSchema.parse(await request.json());
    await prisma.notification.updateMany({
      where: { userId: user.id, readAt: null, id },
      data: { readAt: new Date() },
    });
    return apiOk({ ok: true });
  } catch (error) {
    return handleApiError(error, { path: '/api/notifications' });
  }
}
