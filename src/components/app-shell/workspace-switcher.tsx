'use client';

import { Building2, Check, ChevronsUpDown, User } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { translateError } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';

export function WorkspaceSwitcher({
  organizations,
  activeId,
}: {
  organizations: Array<{ id: string; name: string }>;
  activeId: string | null;
}) {
  const router = useRouter();
  const { messages } = useI18n();
  const [isPending, startTransition] = useTransition();
  const active = organizations.find((organization) => organization.id === activeId);

  const handleSelect = (organizationId: string | null) => {
    if (organizationId === activeId) return;
    startTransition(async () => {
      const { error } = await authClient.organization.setActive({ organizationId });
      if (error) {
        toast.error(translateError(messages, error));
        return;
      }
      toast.success(messages.organization.switched);
      router.refresh();
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          disabled={isPending}
          aria-label={`${messages.organization.switch} · ${active?.name ?? messages.common.personalWorkspace}`}
          className="max-w-48 min-w-0 gap-2 px-2"
          data-testid="workspace-switcher"
        >
          {active ? <Building2 className="size-4" /> : <User className="size-4" />}
          <span className="truncate">{active?.name ?? messages.common.personalWorkspace}</span>
          <ChevronsUpDown className="size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem onSelect={() => handleSelect(null)}>
          <User />
          <span className="flex-1">{messages.common.personalWorkspace}</span>
          {!active && <Check />}
        </DropdownMenuItem>
        {organizations.map((organization) => (
          <DropdownMenuItem key={organization.id} onSelect={() => handleSelect(organization.id)}>
            <Building2 />
            <span className="flex-1">{organization.name}</span>
            {organization.id === activeId && <Check />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
