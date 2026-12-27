import { z } from 'zod';

import { apiError, handleApiError } from '@/lib/api-error';
import { requireApiSession } from '@/lib/auth-server';
import { fileResponse, getDocument, imagePreviewResponse } from '@/lib/files';
import { requirePermission } from '@/lib/permissions';
import { getWorkspace } from '@/lib/workspace';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiSession();
    const id = z.uuid().safeParse((await params).id);
    if (!id.success) return apiError('Not found', 404);
    const workspace = await getWorkspace(session);
    requirePermission(workspace, 'files:read');
    const file = await getDocument(workspace, id.data);
    if (new URL(_request.url).searchParams.has('preview')) return await imagePreviewResponse(file);
    requirePermission(workspace, 'files:export');
    return fileResponse(file, 'attachment');
  } catch (error) {
    return handleApiError(error, { path: '/api/files/[id]' });
  }
}
