'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';

import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { translateError } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';
import { createPasswordSchema } from '@/lib/form-schemas';

type PasswordValues = z.infer<ReturnType<typeof createPasswordSchema>>;

export function PasswordCard() {
  const router = useRouter();
  const { messages } = useI18n();
  const t = messages.settings;
  const schema = useMemo(() => createPasswordSchema(messages.validation), [messages]);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const onSubmit = async (values: PasswordValues) => {
    const { error } = await authClient.changePassword({
      currentPassword: values.currentPassword,
      newPassword: values.newPassword,
      revokeOtherSessions: true,
    });
    if (error) {
      toast.error(translateError(messages, error));
      return;
    }
    toast.success(t.passwordUpdated);
    reset();
    router.refresh();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.passwordTitle}</CardTitle>
        <CardDescription>{t.passwordDescription}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="flex max-w-md flex-col gap-4" noValidate>
          <FormField
            id="current-password"
            label={t.currentPassword}
            type="password"
            autoComplete="current-password"
            error={errors.currentPassword?.message}
            {...register('currentPassword')}
          />
          <FormField
            id="new-password"
            label={messages.auth.newPassword}
            type="password"
            autoComplete="new-password"
            error={errors.newPassword?.message}
            {...register('newPassword')}
          />
          <FormField
            id="confirm-new-password"
            label={messages.auth.confirmNewPassword}
            type="password"
            autoComplete="new-password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
          <Button type="submit" className="w-fit" disabled={isSubmitting}>
            {isSubmitting ? t.updating : messages.auth.updatePassword}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
