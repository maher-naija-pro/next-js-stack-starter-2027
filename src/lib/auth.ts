import { apiKey } from '@better-auth/api-key';
import { passkey } from '@better-auth/passkey';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { admin, organization, twoFactor } from 'better-auth/plugins';
import { adminAc, userAc } from 'better-auth/plugins/admin/access';

import { siteConfig } from '@/config/site';
import { getRequestLocale } from '@/i18n/request';
import { prepareOrganizationDeletion, prepareUserDeletion } from '@/lib/account-deletion';
import { afterAuthRequest, beforeAuthRequest, RATE_LIMITED_PATHS } from '@/lib/auth-hooks';
import { sendInvitationEmail, sendPasswordResetEmail, sendVerificationEmail } from '@/lib/email';
import { env } from '@/lib/env';
import { notify } from '@/lib/notifications';
import { prisma } from '@/lib/prisma';

const socialProviders: Record<string, { clientId: string; clientSecret: string }> = {};

if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
  socialProviders.github = {
    clientId: env.GITHUB_CLIENT_ID,
    clientSecret: env.GITHUB_CLIENT_SECRET,
  };
}

if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
  socialProviders.google = {
    clientId: env.GOOGLE_CLIENT_ID,
    clientSecret: env.GOOGLE_CLIENT_SECRET,
  };
}

const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build';

/**
 * Blocking sign-in until the email is verified only makes sense if emails are really sent.
 * Without a provider, the link is logged and the app shows a reminder instead.
 */
const requireEmailVerification = env.REQUIRE_EMAIL_VERIFICATION ?? Boolean(env.RESEND_API_KEY);

export const auth = betterAuth({
  appName: siteConfig.name,
  baseURL: env.BETTER_AUTH_URL ?? (isBuildPhase ? 'http://localhost:5002' : undefined),
  secret:
    env.BETTER_AUTH_SECRET ??
    (isBuildPhase ? 'build-only-placeholder-secret-never-used-at-runtime' : undefined),
  database: prismaAdapter(prisma, {
    provider: 'postgresql',
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    requireEmailVerification,
    revokeSessionsOnPasswordReset: true,
    async sendResetPassword({ user, url }, request) {
      await sendPasswordResetEmail(user.email, url, getRequestLocale(request));
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    async sendVerificationEmail({ user, url }, request) {
      await sendVerificationEmail(user.email, url, getRequestLocale(request));
    },
  },
  user: {
    // Asks for the password, or for a recent sign-in when the account has none (OAuth, passkey).
    deleteUser: { enabled: true },
  },
  databaseHooks: {
    user: {
      delete: {
        async before(user) {
          await prepareUserDeletion(user.id);
        },
      },
    },
  },
  rateLimit: {
    // Better Auth's own limiter (production only) covers the other endpoints. On these ones it
    // would add a second, hidden limit to AUTH_RATE_LIMIT_PER_MINUTE.
    customRules: Object.fromEntries([...RATE_LIMITED_PATHS].map((path) => [path, false as const])),
  },
  hooks: {
    before: beforeAuthRequest,
    after: afterAuthRequest,
  },
  socialProviders,
  plugins: [
    admin({
      defaultRole: 'user',
      adminRoles: ['admin'],
      // Support agents have no user management right; tickets check the role themselves.
      roles: { admin: adminAc, user: userAc, support: userAc },
    }),
    twoFactor({ issuer: siteConfig.name }),
    passkey({ rpName: siteConfig.name }),
    organization({
      teams: { enabled: true, defaultTeam: { enabled: false }, allowRemovingAllTeams: true },
      requireEmailVerificationOnInvitation: true,
      cancelPendingInvitationsOnReInvite: true,
      async sendInvitationEmail({ id, email, inviter, organization }, request) {
        await sendInvitationEmail(
          email,
          `${siteConfig.url}/accept-invitation/${id}`,
          getRequestLocale(request),
          { inviter: inviter.user.name, organization: organization.name },
        );
      },
      organizationHooks: {
        async afterCreateInvitation({ invitation, inviter, organization }) {
          const invitee = await prisma.user.findUnique({ where: { email: invitation.email } });
          if (!invitee?.emailVerified) return;
          await notify(
            invitee.id,
            'organization.invited',
            { organization: organization.name, inviter: inviter.name },
            `/accept-invitation/${invitation.id}`,
          );
        },
        async afterAcceptInvitation({ invitation, user, organization }) {
          await notify(
            invitation.inviterId,
            'organization.joined',
            { organization: organization.name, member: user.name },
            '/organization',
          );
        },
        async beforeDeleteOrganization({ organization }) {
          await prepareOrganizationDeletion(organization.id);
        },
      },
    }),
    apiKey({
      defaultPrefix: 'sk_app_',
      requireName: true,
      rateLimit: { enabled: true, timeWindow: 60_000, maxRequests: 120 },
    }),
    // Must remain the last plugin so Server Actions can set session cookies.
    nextCookies(),
  ],
});

export type AuthSession = typeof auth.$Infer.Session;
export type AuthUser = AuthSession['user'];

export function getEnabledSocialProviders(): Array<'github' | 'google'> {
  const providers: Array<'github' | 'google'> = [];
  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) providers.push('github');
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) providers.push('google');
  return providers;
}
