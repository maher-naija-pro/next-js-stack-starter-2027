import { apiError, apiOk, handleApiError } from '@/lib/api-error';
import { requireApiSession } from '@/lib/auth-server';
import { createDocument, readUpload } from '@/lib/files';
import { checkRateLimit } from '@/lib/rate-limit';
import { getWorkspace } from '@/lib/workspace';

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    const limit = await checkRateLimit(`upload:${session.user.id}`);
    if (!limit.allowed) return apiError('Too many requests', 429, { code: 'TOO_MANY_REQUESTS' });

    const file = await createDocument(await getWorkspace(session), await readUpload(request));
    return apiOk({ id: file.id, name: file.name, size: file.size }, { status: 201 });
  } catch (error) {
    return handleApiError(error, { path: '/api/files' });
  }
}
