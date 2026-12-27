import { z } from 'zod';

import { modules } from '@/config/modules';
import { apiError, handleApiError } from '@/lib/api-error';
import { isSupportStaff, requireApiSession } from '@/lib/auth-server';
import { prisma } from '@/lib/prisma';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!modules.support) return apiError('Not found', 404);
    const { user } = await requireApiSession();
    const id = z.uuid().safeParse((await params).id);
    if (!id.success) return apiError('Not found', 404);
    const file = await prisma.supportAttachment.findFirst({
      where: {
        id: id.data,
        ...(isSupportStaff(user) ? {} : { message: { ticket: { userId: user.id } } }),
      },
      select: { name: true, content: true },
    });
    if (!file) return apiError('Not found', 404);

    // Never render untrusted content on the application origin.
    return new Response(file.content, {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    return handleApiError(error, { path: '/api/support/attachments/[id]' });
  }
}
