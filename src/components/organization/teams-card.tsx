'use client';

import { Trash2, X } from 'lucide-react';
import { useState } from 'react';

import { useOrganizationAction } from '@/components/organization/use-organization-action';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { format } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';

export function TeamsCard({
  teams,
  members,
  canManage,
}: {
  teams: Array<{ id: string; name: string; memberIds: string[] }>;
  members: Array<{ id: string; name: string }>;
  canManage: boolean;
}) {
  const { messages } = useI18n();
  const t = messages.organization;
  const { run, isPending } = useOrganizationAction();
  const [name, setName] = useState('');

  const handleCreate = (event: React.FormEvent) => {
    event.preventDefault();
    run(
      () => authClient.organization.createTeam({ name: name.trim() }),
      t.teamCreated,
      () => setName(''),
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.teams}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {teams.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.teamsEmpty}</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {teams.map((team) => {
              const inTeam = members.filter((member) => team.memberIds.includes(member.id));
              const others = members.filter((member) => !team.memberIds.includes(member.id));
              return (
                <li key={team.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                  <span className="mr-2 text-sm font-medium">{team.name}</span>
                  {inTeam.map((member) => (
                    <Badge key={member.id} variant="secondary">
                      {member.name}
                      {canManage && (
                        <button
                          type="button"
                          className="cursor-pointer rounded-full hover:text-destructive"
                          disabled={isPending}
                          aria-label={format(t.removeFromTeam, {
                            member: member.name,
                            name: team.name,
                          })}
                          onClick={() =>
                            run(
                              () =>
                                authClient.organization.removeTeamMember({
                                  teamId: team.id,
                                  userId: member.id,
                                }),
                              t.memberRemoved,
                            )
                          }
                        >
                          <X className="size-3" />
                        </button>
                      )}
                    </Badge>
                  ))}
                  {canManage && (
                    <span className="ml-auto flex items-center gap-1">
                      {others.length > 0 && (
                        <Select
                          value=""
                          disabled={isPending}
                          aria-label={format(t.addToTeam, { name: team.name })}
                          onChange={(event) =>
                            run(
                              () =>
                                authClient.organization.addTeamMember({
                                  teamId: team.id,
                                  userId: event.target.value,
                                }),
                              t.roleUpdated,
                            )
                          }
                        >
                          <option value="" disabled>
                            +
                          </option>
                          {others.map((member) => (
                            <option key={member.id} value={member.id}>
                              {member.name}
                            </option>
                          ))}
                        </Select>
                      )}
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        disabled={isPending}
                        aria-label={format(t.removeTeam, { name: team.name })}
                        onClick={() =>
                          run(
                            () => authClient.organization.removeTeam({ teamId: team.id }),
                            t.teamRemoved,
                          )
                        }
                      >
                        <Trash2 />
                      </Button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {canManage && (
          <form onSubmit={handleCreate} className="flex max-w-md gap-2">
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t.teamName}
              aria-label={t.teamName}
              maxLength={64}
              required
            />
            <Button type="submit" variant="outline" disabled={isPending}>
              {t.createTeam}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
