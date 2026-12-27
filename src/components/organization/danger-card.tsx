'use client';

import { useState } from 'react';

import { FormField } from '@/components/form-field';
import { useOrganizationAction } from '@/components/organization/use-organization-action';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { format } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';

export function DangerCard({
  organization,
  canDelete,
}: {
  organization: { id: string; name: string };
  canDelete: boolean;
}) {
  const { messages } = useI18n();
  const t = messages.organization;
  const { run, isPending } = useOrganizationAction();
  const [confirmation, setConfirmation] = useState('');
  const organizationId = organization.id;

  return (
    <Card className="ring-destructive/30">
      <CardContent className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={isPending}
          onClick={() => run(() => authClient.organization.leave({ organizationId }), t.left)}
        >
          {t.leave}
        </Button>
        {canDelete && (
          <Dialog onOpenChange={() => setConfirmation('')}>
            <DialogTrigger asChild>
              <Button size="sm" variant="destructive">
                {t.danger}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t.danger}</DialogTitle>
                <DialogDescription>{t.dangerDescription}</DialogDescription>
              </DialogHeader>
              <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  run(() => authClient.organization.delete({ organizationId }), t.deleted);
                }}
              >
                <FormField
                  id="delete-organization"
                  label={format(t.confirmDelete, { name: organization.name })}
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  autoComplete="off"
                />
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={isPending || confirmation !== organization.name}
                >
                  {t.danger}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </CardContent>
    </Card>
  );
}
