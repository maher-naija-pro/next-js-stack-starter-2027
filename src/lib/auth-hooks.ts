import { APIError, createAuthMiddleware } from 'better-auth/api';

import { getMessages } from '@/i18n';
import { getRequestLocale } from '@/i18n/request';
import { recordAudit } from '@/lib/audit';
import { CAPTCHA_HEADER, verifyCaptcha } from '@/lib/captcha';
import { authRateLimiter, checkRateLimit, getClientIp } from '@/lib/rate-limit';

export const RATE_LIMITED_PATHS = new Set([
  '/sign-in/email',
  '/sign-up/email',
  '/request-password-reset',
  '/reset-password',
  '/send-verification-email',
  '/change-password',
  '/delete-user',
  '/two-factor/enable',
  '/two-factor/disable',
  '/two-factor/verify-totp',
  '/two-factor/verify-backup-code',
  '/organization/invite-member',
]);

/** Endpoints that create accounts or send emails without being signed in. */
const CAPTCHA_PATHS = new Set(['/sign-up/email', '/request-password-reset']);

/** Rate limiting and proof-of-work, applied to HTTP calls only (not to `auth.api` on the server). */
export const beforeAuthRequest = createAuthMiddleware(async (ctx) => {
  if (!ctx.request) return;
  const { errors } = getMessages(getRequestLocale(ctx.request));

  if (RATE_LIMITED_PATHS.has(ctx.path)) {
    const limit = await checkRateLimit(`${ctx.path}:${getClientIp(ctx.request)}`, authRateLimiter);
    if (!limit.allowed) {
      throw new APIError(
        'TOO_MANY_REQUESTS',
        { message: errors.tooManyRequests, code: 'TOO_MANY_REQUESTS' },
        { 'Retry-After': String(limit.retryAfterSeconds) },
      );
    }
  }

  if (CAPTCHA_PATHS.has(ctx.path)) {
    if (!(await verifyCaptcha(ctx.request.headers.get(CAPTCHA_HEADER)))) {
      throw new APIError('BAD_REQUEST', { message: errors.captcha, code: 'CAPTCHA_FAILED' });
    }
  }
});

/** Better Auth endpoint → audit action. Endpoints that are not listed are not recorded. */
const AUDITED_PATHS: Record<string, string> = {
  '/sign-in/email': 'auth.sign_in',
  '/callback/:id': 'auth.sign_in_social',
  '/passkey/verify-authentication': 'auth.sign_in_passkey',
  '/two-factor/verify-totp': 'auth.two_factor_verified',
  '/two-factor/verify-backup-code': 'auth.backup_code_used',
  '/sign-up/email': 'auth.sign_up',
  '/verify-email': 'auth.email_verified',
  '/change-password': 'account.password_changed',
  '/reset-password': 'account.password_reset',
  '/two-factor/enable': 'account.two_factor_setup',
  '/two-factor/disable': 'account.two_factor_disabled',
  '/passkey/verify-registration': 'account.passkey_added',
  '/passkey/delete-passkey': 'account.passkey_removed',
  '/api-key/delete': 'api_key.deleted',
  '/admin/set-role': 'admin.role_changed',
  '/admin/ban-user': 'admin.user_banned',
  '/admin/unban-user': 'admin.user_unbanned',
  '/admin/remove-user': 'admin.user_removed',
  '/admin/set-user-password': 'admin.password_changed',
  '/admin/revoke-user-sessions': 'admin.sessions_revoked',
  '/admin/impersonate-user': 'admin.impersonation_started',
  '/admin/stop-impersonating': 'admin.impersonation_stopped',
  '/organization/create': 'organization.created',
  '/organization/update': 'organization.updated',
  '/organization/delete': 'organization.deleted',
  '/organization/invite-member': 'organization.member_invited',
  '/organization/cancel-invitation': 'organization.invitation_canceled',
  '/organization/accept-invitation': 'organization.invitation_accepted',
  '/organization/remove-member': 'organization.member_removed',
  '/organization/update-member-role': 'organization.member_role_changed',
  '/organization/leave': 'organization.member_left',
  '/organization/create-team': 'organization.team_created',
  '/organization/remove-team': 'organization.team_removed',
};

/** Request fields worth keeping. Anything else (passwords, codes, tokens) is never recorded. */
const AUDITED_FIELDS = ['role', 'banReason', 'banExpiresIn', 'name', 'memberIdOrEmail'] as const;

function pickMetadata(body: Record<string, unknown>, impersonatedBy?: string | null) {
  const metadata: Record<string, string | number> = {};
  for (const field of AUDITED_FIELDS) {
    const value = body[field];
    if (typeof value === 'string' || typeof value === 'number') metadata[field] = value;
  }
  if (impersonatedBy) metadata.impersonatedBy = impersonatedBy;
  return metadata;
}

export const afterAuthRequest = createAuthMiddleware(async (ctx) => {
  const action = AUDITED_PATHS[ctx.path];
  if (!action) return;

  const failed = ctx.context.returned instanceof APIError;
  // Failed attempts are only interesting for sign-ins.
  if (failed && ctx.path !== '/sign-in/email') return;

  const body = (ctx.body ?? {}) as Record<string, unknown>;
  const session = ctx.context.session ?? ctx.context.newSession;
  // Server Actions call `auth.api` with the headers only.
  const headers = ctx.request?.headers ?? ctx.headers;
  const targetId = [body.userId, body.memberId, body.teamId, body.invitationId, body.keyId].find(
    (value) => typeof value === 'string',
  ) as string | undefined;

  await recordAudit({
    action: failed ? 'auth.sign_in_failed' : action,
    actorId: session?.user.id,
    organizationId: typeof body.organizationId === 'string' ? body.organizationId : undefined,
    targetId,
    ipAddress: headers ? getClientIp({ headers }) : undefined,
    metadata: pickMetadata(body, session?.session.impersonatedBy as string | undefined),
  });
});
