'use client';

import { UserMinus } from 'lucide-react';

import { getRoleLabel, MEMBER_ROLES, type MemberRole } from '@/components/organization/roles';
import { useOrganizationAction } from '@/components/organization/use-organization-action';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { format } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';

type MemberEntry = {
  id: string;
  role: string;
  user: { id: string; name: string; email: string; image: string | null };
};

export function MembersCard({
  members,
  currentUserId,
  canManage,
  isOwner,
}: {
  members: MemberEntry[];
  currentUserId: string;
  canManage: boolean;
  isOwner: boolean;
}) {
  const { messages } = useI18n();
  const t = messages.organization;
  const { run, isPending } = useOrganizationAction();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.members}</CardTitle>
        <CardDescription>{format(t.membersCount, { count: members.length })}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border rounded-lg border border-border">
          {members.map(({ id, role, user }) => {
            // Only an owner can change another owner; everybody leaves with "Leave organization".
            const editable =
              canManage && user.id !== currentUserId && (isOwner || !role.includes('owner'));
            return (
              <li key={id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <Avatar className="size-8">
                  {user.image && <AvatarImage src={user.image} alt="" />}
                  <AvatarFallback>{user.name.slice(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {user.name}
                    {user.id === currentUserId && (
                      <span className="text-muted-foreground"> ({t.you})</span>
                    )}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                </div>
                {editable ? (
                  <>
                    <Select
                      aria-label={format(t.changeRole, { name: user.name })}
                      value={role}
                      disabled={isPending}
                      onChange={(event) =>
                        run(
                          () =>
                            authClient.organization.updateMemberRole({
                              memberId: id,
                              role: event.target.value as MemberRole,
                            }),
                          t.roleUpdated,
                        )
                      }
                    >
                      {MEMBER_ROLES.filter((option) => isOwner || option !== 'owner').map(
                        (option) => (
                          <option key={option} value={option}>
                            {getRoleLabel(messages, option)}
                          </option>
                        ),
                      )}
                    </Select>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      disabled={isPending}
                      aria-label={format(t.removeMember, { name: user.name })}
                      onClick={() =>
                        run(
                          () => authClient.organization.removeMember({ memberIdOrEmail: id }),
                          t.memberRemoved,
                        )
                      }
                    >
                      <UserMinus />
                    </Button>
                  </>
                ) : (
                  <Badge variant="secondary">{getRoleLabel(messages, role)}</Badge>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
