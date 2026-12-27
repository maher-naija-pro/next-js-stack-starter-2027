import { apiOk, handleApiError } from '@/lib/api-error';
import { requireApiSession } from '@/lib/auth-server';
import { requirePermission } from '@/lib/permissions';
import { searchItems } from '@/lib/search';
import { getWorkspace } from '@/lib/workspace';

export async function GET(request: Request) {
  try {
    const session = await requireApiSession();
    const query = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 100);
    if (query.length < 2) return apiOk({ results: [] });
    const workspace = await getWorkspace(session);
    requirePermission(workspace, 'items:read');
    return apiOk({ results: await searchItems(workspace, query) });
  } catch (error) {
    return handleApiError(error, { path: '/api/search' });
  }
}
