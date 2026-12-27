import { z } from 'zod';

import { apiError, handleApiError } from '@/lib/api-error';
import { requireApiSession } from '@/lib/auth-server';
import { fileResponse } from '@/lib/files';
import { prisma } from '@/lib/prisma';
import { getWorkspace, workspaceWhere } from '@/lib/workspace';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiSession();
    const id = z.uuid().safeParse((await params).id);
    const file =
      id.success &&
      (await prisma.storedFile.findFirst({
        where: { id: id.data, kind: 'DOCUMENT', ...workspaceWhere(await getWorkspace(session)) },
      }));
    if (!file) return apiError('Not found', 404);
    return fileResponse(file, 'attachment');
  } catch (error) {
    return handleApiError(error, { path: '/api/files/[id]' });
  }
}
