'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';

import { Captcha, type CaptchaHandle } from '@/components/captcha';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { translateError } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';
import { createForgotSchema } from '@/lib/form-schemas';

type ForgotValues = z.infer<ReturnType<typeof createForgotSchema>>;

export function ForgotPasswordForm() {
  const { messages } = useI18n();
  const t = messages.auth;
  const schema = useMemo(() => createForgotSchema(messages.validation), [messages]);
  const captcha = useRef<CaptchaHandle>(null);
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotValues) => {
    const solution = await captcha.current?.solve();
    const { error } = await authClient.requestPasswordReset(
      { email: values.email, redirectTo: '/reset-password' },
      { headers: { 'x-altcha': solution ?? '' } },
    );

    if (error) {
      toast.error(translateError(messages, error));
      return;
    }

    setSent(true);
    toast.success(t.resetLinkSent);
  };

  if (sent) {
    return (
      <div className="flex flex-col gap-4 text-sm">
        <p className="rounded-lg border border-border bg-muted/40 p-3 text-muted-foreground">
          {t.resetInbox}
        </p>
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">{t.backToSignIn}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <form
        onSubmit={handleSubmit(onSubmit)}
        method="post"
        className="flex flex-col gap-4"
        noValidate
      >
        <FormField
          id="forgot-email"
          label={t.email}
          type="email"
          autoComplete="email"
          placeholder={t.emailPlaceholder}
          error={errors.email?.message}
          {...register('email')}
        />
        <Captcha ref={captcha} />

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? t.sendingResetLink : t.sendResetLink}
        </Button>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        {t.rememberedPassword}{' '}
        <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
          {messages.common.signIn}
        </Link>
      </p>
    </div>
  );
}
