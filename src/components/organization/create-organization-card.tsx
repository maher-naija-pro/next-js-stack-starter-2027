'use client';

import { useState } from 'react';

import { FormField } from '@/components/form-field';
import { useOrganizationAction } from '@/components/organization/use-organization-action';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';

function toSlug(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function CreateOrganizationCard({ hint }: { hint: string }) {
  const { messages } = useI18n();
  const t = messages.organization;
  const { run, isPending } = useOrganizationAction();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    // The new organization becomes the active workspace.
    run(
      () => authClient.organization.create({ name: name.trim(), slug: slug ?? toSlug(name) }),
      t.created,
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.create}</CardTitle>
        <CardDescription>
          {hint} {t.createDescription}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex max-w-md flex-col gap-4">
          <FormField
            id="organization-name"
            label={t.name}
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            maxLength={64}
            required
          />
          <FormField
            id="organization-slug"
            label={t.slug}
            value={slug ?? toSlug(name)}
            onChange={(event) => setSlug(event.target.value)}
            pattern="[a-z0-9]([a-z0-9\-]*[a-z0-9])?"
            maxLength={48}
            required
          />
          <Button type="submit" className="w-fit" disabled={isPending}>
            {isPending ? messages.common.creating : t.create}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
