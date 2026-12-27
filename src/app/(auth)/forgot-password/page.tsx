import type { Metadata } from 'next';

import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getServerMessages } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return { title: messages.auth.forgotTitle };
}

export default async function ForgotPasswordPage() {
  const { messages } = await getServerMessages();

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>{messages.auth.forgotTitle}</h1>
        </CardTitle>
        <CardDescription>{messages.auth.forgotSubtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        <ForgotPasswordForm />
      </CardContent>
    </Card>
  );
}
