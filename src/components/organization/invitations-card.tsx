'use client';

import { X } from 'lucide-react';
import { useState } from 'react';

import { FormField } from '@/components/form-field';
import { getRoleLabel } from '@/components/organization/roles';
import { useOrganizationAction } from '@/components/organization/use-organization-action';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { format, formatDate } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';

type InvitationEntry = { id: string; email: string; role: string | null; expiresAt: Date };

export function InvitationsCard({ invitations }: { invitations: InvitationEntry[] }) {
  const { locale, messages } = useI18n();
  const t = messages.organization;
  const { run, isPending } = useOrganizationAction();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'member' | 'admin'>('member');

  const handleInvite = (event: React.FormEvent) => {
    event.preventDefault();
    run(
      () => authClient.organization.inviteMember({ email, role, resend: true }),
      t.inviteSent,
      () => setEmail(''),
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.inviteTitle}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form onSubmit={handleInvite} className="flex flex-wrap items-end gap-3">
          <FormField
            id="invite-email"
            label={messages.common.email}
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="invite-role">{messages.common.role}</Label>
            <Select
              id="invite-role"
              value={role}
              onChange={(event) => setRole(event.target.value as 'member' | 'admin')}
            >
              <option value="member">{t.roleMember}</option>
              <option value="admin">{t.roleAdmin}</option>
            </Select>
          </div>
          <Button type="submit" disabled={isPending}>
            {t.invite}
          </Button>
        </form>

        <div>
          <h3 className="mb-2 text-sm font-medium">{t.pending}</h3>
          {invitations.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.pendingEmpty}</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {invitations.map((invitation) => (
                <li key={invitation.id} className="flex items-center gap-3 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{invitation.email}</p>
                    <p className="text-xs text-muted-foreground">
                      {format(t.expires, { date: formatDate(invitation.expiresAt, locale) })}
                    </p>
                  </div>
                  <Badge variant="outline">{getRoleLabel(messages, invitation.role)}</Badge>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    disabled={isPending}
                    aria-label={format(t.cancelInvitation, { email: invitation.email })}
                    onClick={() =>
                      run(
                        () =>
                          authClient.organization.cancelInvitation({ invitationId: invitation.id }),
                        t.invitationCanceled,
                      )
                    }
                  >
                    <X />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
