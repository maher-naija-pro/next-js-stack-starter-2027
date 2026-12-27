import { apiError, apiOk, handleApiError } from '@/lib/api-error';
import { requireApiSession } from '@/lib/auth-server';
import { readUpload, removeAvatar, saveAvatar } from '@/lib/files';
import { checkRateLimit, formRateLimiter } from '@/lib/rate-limit';

export async function POST(request: Request) {
  try {
    const { user } = await requireApiSession();
    const limit = await checkRateLimit(`avatar:${user.id}`, formRateLimiter);
    if (!limit.allowed) return apiError('Too many requests', 429, { code: 'TOO_MANY_REQUESTS' });
    return apiOk({ image: await saveAvatar(user.id, await readUpload(request)) });
  } catch (error) {
    return handleApiError(error, { path: '/api/account/avatar' });
  }
}

export async function DELETE() {
  try {
    const { user } = await requireApiSession();
    await removeAvatar(user.id);
    return apiOk({ image: null });
  } catch (error) {
    return handleApiError(error, { path: '/api/account/avatar' });
  }
}
