import { z } from 'zod';

import { apiError, handleApiError } from '@/lib/api-error';
import { requireApiSession } from '@/lib/auth-server';
import { fileResponse } from '@/lib/files';
import { prisma } from '@/lib/prisma';

/** Avatars are visible to every signed-in user (members lists, administration). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireApiSession();
    const id = z.uuid().safeParse((await params).id);
    const file =
      id.success && (await prisma.storedFile.findFirst({ where: { id: id.data, kind: 'AVATAR' } }));
    if (!file) return apiError('Not found', 404);
    return fileResponse(file, 'inline');
  } catch (error) {
    return handleApiError(error, { path: '/api/avatars/[id]' });
  }
}
