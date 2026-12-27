import { apiError, handleApiError } from '@/lib/api-error';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type { Workspace } from '@/lib/workspace';

type Permission = 'read' | 'write';

/**
 * Wraps a public API handler: checks the API key (`Authorization: Bearer …`), its permission and
 * its rate limit, then gives the handler the personal workspace of the key's owner.
 */
export function withApiKey<TContext>(
  permission: Permission,
  handler: (request: Request, workspace: Workspace, context: TContext) => Promise<Response>,
) {
  return async (request: Request, context: TContext): Promise<Response> => {
    try {
      const key = request.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
      if (!key) {
        return apiError('Missing API key', 401, undefined, { 'WWW-Authenticate': 'Bearer' });
      }

      const result = await auth.api.verifyApiKey({ body: { key } });
      if (!result.valid || !result.key) {
        return result.error?.code === 'RATE_LIMITED'
          ? apiError('Rate limit exceeded', 429, undefined, { 'Retry-After': '60' })
          : apiError('Invalid API key', 401, undefined, { 'WWW-Authenticate': 'Bearer' });
      }
      if (!result.key.permissions?.items?.includes(permission)) {
        return apiError(`This API key does not have the "${permission}" permission`, 403);
      }

      const owner = await prisma.user.findUnique({ where: { id: result.key.referenceId } });
      if (!owner || owner.banned) return apiError('Invalid API key', 401);

      return await handler(request, { type: 'personal', userId: owner.id }, context);
    } catch (error) {
      if (error instanceof SyntaxError) return apiError('Invalid JSON body', 400);
      return handleApiError(error, { path: new URL(request.url).pathname });
    }
  };
}
