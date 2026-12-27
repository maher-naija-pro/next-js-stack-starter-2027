import { apiOk, handleApiError } from '@/lib/api-error';
import { requireApiSession } from '@/lib/auth-server';
import { searchItems } from '@/lib/search';
import { getWorkspace } from '@/lib/workspace';

export async function GET(request: Request) {
  try {
    const session = await requireApiSession();
    const query = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 100);
    if (query.length < 2) return apiOk({ results: [] });
    return apiOk({ results: await searchItems(await getWorkspace(session), query) });
  } catch (error) {
    return handleApiError(error, { path: '/api/search' });
  }
}
