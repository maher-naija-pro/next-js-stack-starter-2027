import { apiError, apiOk, handleApiError } from '@/lib/api-error';
import { requireApiSession } from '@/lib/auth-server';
import { folderSchema } from '@/lib/file-media';
import { createDocument, readUpload } from '@/lib/files';
import { requirePermission } from '@/lib/permissions';
import { checkRateLimit } from '@/lib/rate-limit';
import { getWorkspace } from '@/lib/workspace';

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    const limit = await checkRateLimit(`upload:${session.user.id}`);
    if (!limit.allowed) return apiError('Too many requests', 429, { code: 'TOO_MANY_REQUESTS' });

    const workspace = await getWorkspace(session);
    requirePermission(workspace, 'files:create');
    const folder = folderSchema.parse(new URL(request.url).searchParams.get('folder') ?? '');
    const file = await createDocument(workspace, await readUpload(request), folder);
    return apiOk({ id: file.id, name: file.name, size: file.size }, { status: 201 });
  } catch (error) {
    return handleApiError(error, { path: '/api/files' });
  }
}
