'use client';

import { MoreHorizontal } from 'lucide-react';
import { useMemo, useState, useTransition } from 'react';
import { toast } from 'sonner';

import {
  banUserAction,
  revokeUserSessionsAction,
  setRoleAction,
  unbanUserAction,
} from '@/app/(app)/admin/actions';
import { createDataColumns, DataTable } from '@/components/data-table';
import { FormField } from '@/components/form-field';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { modules } from '@/config/modules';
import { format, formatDate, translateError } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';
import type { ActionResult } from '@/lib/safe-action';

type UserRow = {
  id: string;
  name: string;
  email: string;
  role: string | null;
  emailVerified: boolean;
  banned: boolean;
  createdAt: Date;
  items: number;
  isSelf: boolean;
};

const column = createDataColumns<UserRow>();
const BAN_DAYS = [1, 7, 30, 365];

export function UsersTable({
  users,
  ...table
}: {
  users: UserRow[];
  total: number;
  sort: string;
  order: 'asc' | 'desc';
  page: number;
}) {
  const { locale, messages } = useI18n();
  const t = messages.admin;
  const [isPending, startTransition] = useTransition();
  const [banTarget, setBanTarget] = useState<UserRow | null>(null);
  const [reason, setReason] = useState('');
  const [days, setDays] = useState('');

  const columns = useMemo(() => {
    const run = (action: () => Promise<ActionResult<void>>, success: string) => {
      startTransition(async () => {
        const result = await action();
        if (!result.ok) toast.error(result.error);
        else toast.success(success);
      });
    };
    const impersonate = async (userId: string) => {
      const { error } = await authClient.admin.impersonateUser({ userId });
      if (error) toast.error(translateError(messages, error));
      else window.location.assign('/dashboard');
    };

    return column.columns([
      column.accessor('name', {
        header: messages.common.name,
        cell: ({ row: { original: user } }) => (
          <div>
            <p className="font-medium">{user.name}</p>
            <p className="text-xs text-muted-foreground">{user.email}</p>
          </div>
        ),
      }),
      column.accessor('role', {
        header: messages.common.role,
        enableSorting: false,
        cell: (cell) => {
          const isAdmin = cell.getValue() === 'admin';
          return (
            <Badge variant={isAdmin ? 'default' : 'secondary'}>
              {isAdmin ? t.roleAdmin : cell.getValue() === 'support' ? t.roleSupport : t.roleUser}
            </Badge>
          );
        },
      }),
      column.display({
        id: 'status',
        header: messages.dashboard.itemStatus,
        cell: ({ row: { original: user } }) => {
          if (user.banned) return <Badge variant="destructive">{t.banned}</Badge>;
          return user.emailVerified ? (
            <Badge variant="success">{t.verified}</Badge>
          ) : (
            <Badge variant="outline">{t.unverified}</Badge>
          );
        },
      }),
      column.accessor('items', { header: t.items, enableSorting: false }),
      column.accessor('createdAt', {
        header: t.joined,
        cell: (cell) => (
          <span className="text-xs whitespace-nowrap text-muted-foreground">
            {formatDate(cell.getValue(), locale)}
          </span>
        ),
      }),
      column.display({
        id: 'actions',
        header: () => <span className="sr-only">{messages.table.actions}</span>,
        cell: ({ row: { original: user } }) =>
          user.isSelf ? null : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  disabled={isPending}
                  aria-label={format(t.actionsFor, { name: user.name })}
                >
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onSelect={() =>
                    run(
                      () =>
                        setRoleAction({
                          userId: user.id,
                          role: user.role === 'admin' ? 'user' : 'admin',
                        }),
                      t.roleChanged,
                    )
                  }
                >
                  {user.role === 'admin' ? t.makeUser : t.makeAdmin}
                </DropdownMenuItem>
                {modules.support && user.role !== 'admin' && (
                  <DropdownMenuItem
                    onSelect={() =>
                      run(
                        () =>
                          setRoleAction({
                            userId: user.id,
                            role: user.role === 'support' ? 'user' : 'support',
                          }),
                        t.roleChanged,
                      )
                    }
                  >
                    {user.role === 'support' ? t.removeSupport : t.makeSupport}
                  </DropdownMenuItem>
                )}
                {user.role !== 'admin' && !user.banned && (
                  <DropdownMenuItem onSelect={() => void impersonate(user.id)}>
                    {t.impersonate}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  onSelect={() =>
                    run(() => revokeUserSessionsAction({ userId: user.id }), t.sessionsRevoked)
                  }
                >
                  {t.revokeSessions}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {user.banned ? (
                  <DropdownMenuItem
                    onSelect={() => run(() => unbanUserAction({ userId: user.id }), t.userUnbanned)}
                  >
                    {t.unban}
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={() => {
                      setReason('');
                      setDays('');
                      setBanTarget(user);
                    }}
                  >
                    {t.ban}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          ),
      }),
    ]);
  }, [t, messages, locale, isPending]);

  const handleBan = (event: React.FormEvent) => {
    event.preventDefault();
    if (!banTarget) return;
    startTransition(async () => {
      const result = await banUserAction({
        userId: banTarget.id,
        reason,
        days: days ? Number(days) : null,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(t.userBanned);
      setBanTarget(null);
    });
  };

  return (
    <>
      <DataTable
        columns={columns}
        data={users}
        {...table}
        filter={{
          label: messages.dashboard.itemStatus,
          options: [
            { value: 'admin', label: t.roleAdmin },
            { value: 'support', label: t.roleSupport },
            { value: 'banned', label: t.banned },
            { value: 'unverified', label: t.unverified },
          ],
        }}
      />
      <Dialog open={banTarget !== null} onOpenChange={(open) => !open && setBanTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{format(t.banTitle, { name: banTarget?.name ?? '' })}</DialogTitle>
            <DialogDescription>{t.banDescription}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleBan} className="flex flex-col gap-4">
            <FormField
              id="ban-reason"
              label={t.banReason}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={200}
            />
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ban-duration">{t.banDuration}</Label>
              <Select
                id="ban-duration"
                value={days}
                onChange={(event) => setDays(event.target.value)}
              >
                <option value="">{t.banForever}</option>
                {BAN_DAYS.map((count) => (
                  <option key={count} value={count}>
                    {format(t.banDays, { count })}
                  </option>
                ))}
              </Select>
            </div>
            <DialogFooter>
              <Button type="submit" variant="destructive" disabled={isPending}>
                {t.ban}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
