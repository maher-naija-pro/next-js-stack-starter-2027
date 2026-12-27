import { apiKeyClient } from '@better-auth/api-key/client';
import { passkeyClient } from '@better-auth/passkey/client';
import { adminClient, organizationClient, twoFactorClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  plugins: [
    adminClient(),
    organizationClient({ teams: { enabled: true } }),
    // The login form handles the second factor itself, to keep the callback URL.
    twoFactorClient(),
    passkeyClient(),
    apiKeyClient(),
  ],
});

export const { signIn, signUp, signOut, useSession } = authClient;
