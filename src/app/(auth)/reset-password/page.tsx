import type { Metadata } from 'next';

import { ResetPasswordForm } from '@/components/auth/reset-password-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getServerMessages } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return { title: messages.auth.resetTitle };
}

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ token }, { messages }] = await Promise.all([searchParams, getServerMessages()]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>{messages.auth.resetTitle}</h1>
        </CardTitle>
        <CardDescription>{messages.auth.resetSubtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        <ResetPasswordForm token={token} />
      </CardContent>
    </Card>
  );
}
