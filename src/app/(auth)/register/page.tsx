import type { Metadata } from 'next';

import { RegisterForm } from '@/components/auth/register-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getServerMessages } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return { title: messages.auth.createAccount };
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const [{ callbackUrl }, { messages }] = await Promise.all([searchParams, getServerMessages()]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>{messages.auth.registerTitle}</h1>
        </CardTitle>
        <CardDescription>{messages.auth.registerSubtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        <RegisterForm callbackUrl={callbackUrl} />
      </CardContent>
    </Card>
  );
}
