'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';

import { FormError, FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { translateError } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';
import { createResetSchema } from '@/lib/form-schemas';

type ResetValues = z.infer<ReturnType<typeof createResetSchema>>;

export function ResetPasswordForm({ token }: { token?: string }) {
  const router = useRouter();
  const { messages } = useI18n();
  const t = messages.auth;
  const schema = useMemo(() => createResetSchema(messages.validation), [messages]);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(schema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  if (!token) {
    return (
      <div className="flex flex-col gap-4 text-sm">
        <p className="rounded-lg bg-destructive/10 p-3 text-destructive">{t.resetTokenMissing}</p>
        <Button asChild variant="outline" className="w-full">
          <Link href="/forgot-password">{t.requestNewLink}</Link>
        </Button>
      </div>
    );
  }

  const onSubmit = async (values: ResetValues) => {
    setFormError(null);
    const { error } = await authClient.resetPassword({
      newPassword: values.password,
      token,
    });

    if (error) {
      const message = translateError(messages, error);
      setFormError(message);
      toast.error(message);
      return;
    }

    toast.success(t.passwordUpdated);
    router.push('/login');
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      method="post"
      className="flex flex-col gap-4"
      noValidate
    >
      <FormField
        id="reset-password"
        label={t.newPassword}
        type="password"
        autoComplete="new-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <FormField
        id="reset-confirm"
        label={t.confirmNewPassword}
        type="password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />

      <FormError>{formError}</FormError>

      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? t.updatingPassword : t.updatePassword}
      </Button>
    </form>
  );
}
