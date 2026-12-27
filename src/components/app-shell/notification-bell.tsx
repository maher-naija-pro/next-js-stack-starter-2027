'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { format, formatDateTime, type Messages } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { roleLabel } from '@/i18n/role-label';
import type { NotificationType } from '@/lib/notifications';
import { cn } from '@/lib/utils';

type NotificationList = {
  unread: number;
  notifications: Array<{
    id: string;
    type: NotificationType;
    data: Record<string, string>;
    href: string | null;
    readAt: string | null;
    createdAt: string;
  }>;
};

const QUERY_KEY = ['notifications'];

async function fetchNotifications(): Promise<NotificationList> {
  const response = await fetch('/api/notifications');
  if (!response.ok) throw new Error('Could not load notifications');
  return response.json();
}

function getText(messages: Messages, type: NotificationType, data: Record<string, string>) {
  if (type === 'account.role_changed') {
    const role = roleLabel(messages, data.role);
    return format(messages.notifications[type], { role });
  }
  return format(messages.notifications[type] ?? type, data);
}

export function NotificationBell() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { locale, messages } = useI18n();
  const t = messages.notifications;
  const { data } = useQuery({ queryKey: QUERY_KEY, queryFn: fetchNotifications });

  useEffect(() => {
    const source = new EventSource('/api/events');
    const refetch = () => void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    source.addEventListener('notification', refetch);
    // Also catches up on what was sent while the stream was disconnected.
    source.addEventListener('open', refetch);
    return () => source.close();
  }, [queryClient]);

  const markRead = async (id?: string) => {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
  };

  const unread = data?.unread ?? 0;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={unread > 0 ? format(t.unread, { count: unread }) : t.title}
        >
          <Bell />
          {unread > 0 && (
            <span
              data-testid="unread-count"
              className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-white"
            >
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-96 w-80 overflow-y-auto">
        <DropdownMenuLabel>{t.title}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {!data?.notifications.length && (
          <p className="px-2 py-6 text-center text-sm text-muted-foreground">{t.empty}</p>
        )}
        {data?.notifications.map((notification) => (
          <DropdownMenuItem
            key={notification.id}
            className="items-start"
            onSelect={() => {
              if (!notification.readAt) void markRead(notification.id);
              if (notification.href) router.push(notification.href);
            }}
          >
            <span
              className={cn(
                'mt-1.5 size-1.5 shrink-0 rounded-full',
                notification.readAt ? 'bg-transparent' : 'bg-sky-500',
              )}
            />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span>{getText(messages, notification.type, notification.data)}</span>
              <span className="text-xs text-muted-foreground">
                {formatDateTime(notification.createdAt, locale)}
              </span>
            </span>
          </DropdownMenuItem>
        ))}
        {unread > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="justify-center" onSelect={() => void markRead()}>
              {t.markAllRead}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
