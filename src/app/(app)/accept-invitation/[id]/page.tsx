import type { Metadata } from 'next';

import { InvitationActions } from '@/components/organization/invitation-actions';
import { getRoleLabel } from '@/components/organization/roles';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { format } from '@/i18n';
import { getServerMessages } from '@/i18n/server';
import { requireAuth } from '@/lib/auth-server';
import { prisma } from '@/lib/prisma';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return { title: messages.organization.accept };
}

export default async function AcceptInvitationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireAuth(`/accept-invitation/${id}`);
  const [{ messages }, invitation] = await Promise.all([
    getServerMessages(),
    prisma.invitation.findFirst({
      where: {
        id,
        email: session.user.email,
        status: 'pending',
        expiresAt: { gt: new Date() },
      },
      include: { organization: { select: { name: true } }, user: { select: { name: true } } },
    }),
  ]);
  const t = messages.organization;

  if (!invitation) {
    return (
      <Card className="mx-auto max-w-md">
        <CardContent className="text-sm text-muted-foreground">{t.invitationInvalid}</CardContent>
      </Card>
    );
  }

  const organization = invitation.organization.name;
  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>{format(t.invitationTitle, { organization })}</CardTitle>
        <CardDescription>
          {format(t.invitationDescription, {
            organization,
            inviter: invitation.user.name,
            role: getRoleLabel(messages, invitation.role).toLowerCase(),
          })}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {session.user.emailVerified ? (
          <InvitationActions invitationId={invitation.id} organization={organization} />
        ) : (
          <p className="text-sm text-muted-foreground">{t.verifyFirst}</p>
        )}
      </CardContent>
    </Card>
  );
}
