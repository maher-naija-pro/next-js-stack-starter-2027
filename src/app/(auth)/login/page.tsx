import type { Metadata } from 'next';

import { LoginForm } from '@/components/auth/login-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getServerMessages } from '@/i18n/server';
import { getEnabledSocialProviders } from '@/lib/auth';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return { title: messages.common.signIn };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const [{ callbackUrl }, { messages }] = await Promise.all([searchParams, getServerMessages()]);
  const socialProviders = getEnabledSocialProviders();

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>{messages.auth.loginTitle}</h1>
        </CardTitle>
        <CardDescription>{messages.auth.loginSubtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        <LoginForm callbackUrl={callbackUrl} socialProviders={socialProviders} />
      </CardContent>
    </Card>
  );
}
