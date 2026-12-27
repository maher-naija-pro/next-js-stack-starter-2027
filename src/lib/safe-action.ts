import { APIError } from 'better-auth/api';
import { unstable_rethrow } from 'next/navigation';
import { z } from 'zod';

import { getMessages, translateError } from '@/i18n';
import { getServerMessages } from '@/i18n/server';
import { AppError } from '@/lib/api-error';
import type { AuthSession } from '@/lib/auth';
import { getServerSession, isAdmin, isSupportStaff } from '@/lib/auth-server';
import { captureError } from '@/lib/error-log';

export type ActionResult<TData = void> =
  { ok: true; data: TData } | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

export type ActionContext<TRequireAuth extends boolean> = TRequireAuth extends true
  ? { session: AuthSession }
  : { session: AuthSession | null };

type CreateActionOptions<TSchema extends z.ZodType, TRequireAuth extends boolean> = {
  schema: TSchema;
  requireAuth?: TRequireAuth;
  requireAdmin?: boolean;
  requireSupport?: boolean;
  name?: string;
};

async function getActionMessages() {
  // `cookies()` is not available outside of a request (unit tests).
  return getServerMessages().then(
    ({ messages }) => messages,
    () => getMessages(),
  );
}

/** `AppError` and Better Auth errors are expected outcomes; their code selects the translation. */
function getExpectedError(error: unknown): { code?: string; message: string } | null {
  if (error instanceof AppError) return { code: error.code, message: error.message };
  if (error instanceof APIError && error.statusCode < 500) {
    return { code: error.body?.code, message: error.message };
  }
  return null;
}

/**
 * Reusable Server Action wrapper providing:
 * 1. Zod schema validation with structured field errors
 * 2. Optional session & admin RBAC checks
 * 3. Consistent discriminated-union responses, translated for the user
 *
 * Throw an `AppError` to show a specific message. Any other error is logged and reported as a
 * generic failure, so that internal details never reach the browser.
 */
export function createAction<
  TSchema extends z.ZodType,
  TData,
  TRequireAuth extends boolean = false,
>(
  options: CreateActionOptions<TSchema, TRequireAuth>,
  handler: (input: z.infer<TSchema>, ctx: ActionContext<TRequireAuth>) => Promise<TData>,
): (rawInput: z.input<TSchema>) => Promise<ActionResult<TData>> {
  return async (rawInput: z.input<TSchema>): Promise<ActionResult<TData>> => {
    const messages = await getActionMessages();
    const parsed = options.schema.safeParse(rawInput);
    if (!parsed.success) {
      const flattened = z.flattenError(parsed.error);
      return {
        ok: false,
        error: flattened.formErrors[0] ?? messages.errors.checkFields,
        fieldErrors: flattened.fieldErrors as Record<string, string[]>,
      };
    }

    const needsSession = Boolean(
      options.requireAuth || options.requireAdmin || options.requireSupport,
    );
    const session = needsSession ? await getServerSession() : null;

    if (needsSession && !session) {
      return { ok: false, error: messages.errors.unauthorized };
    }

    if (
      (options.requireAdmin && !isAdmin(session?.user)) ||
      (options.requireSupport && !isSupportStaff(session?.user))
    ) {
      return { ok: false, error: messages.errors.forbidden };
    }

    try {
      const data = await handler(parsed.data, {
        session,
      } as ActionContext<TRequireAuth>);
      return { ok: true, data };
    } catch (error) {
      // redirect() and notFound() work by throwing.
      unstable_rethrow(error);
      const expected = getExpectedError(error);
      if (expected) return { ok: false, error: translateError(messages, expected) };
      await captureError(error, {
        source: 'action',
        path: options.name ?? 'unnamed',
        userId: session?.user.id,
      });
      return { ok: false, error: messages.errors.generic };
    }
  };
}
