'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';

import { ResendVerificationButton } from '@/components/auth/resend-verification-button';
import { Captcha, type CaptchaHandle } from '@/components/captcha';
import { FormError, FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { format, translateError } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';
import { createRegisterSchema } from '@/lib/form-schemas';
import { getSafeRedirect } from '@/lib/utils';

type RegisterValues = z.infer<ReturnType<typeof createRegisterSchema>>;

export function RegisterForm({ callbackUrl }: { callbackUrl?: string }) {
  const router = useRouter();
  const { messages } = useI18n();
  const t = messages.auth;
  const schema = useMemo(() => createRegisterSchema(messages.validation), [messages]);
  const captcha = useRef<CaptchaHandle>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const safeCallback = getSafeRedirect(callbackUrl);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });

  const onSubmit = async (values: RegisterValues) => {
    setFormError(null);
    const solution = await captcha.current?.solve();
    const { data, error } = await authClient.signUp.email(
      {
        name: values.name,
        email: values.email,
        password: values.password,
        callbackURL: safeCallback,
      },
      { headers: { 'x-altcha': solution ?? '' } },
    );

    if (error) {
      const message = translateError(messages, error);
      setFormError(message);
      toast.error(message);
      return;
    }

    // No session yet: the email address has to be verified first.
    if (!data.token) {
      setPendingEmail(values.email);
      return;
    }

    toast.success(t.accountCreated);
    router.push(safeCallback);
    router.refresh();
  };

  if (pendingEmail) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="grid size-10 place-items-center rounded-full bg-muted">
          <MailCheck className="size-5" />
        </span>
        <div>
          <h2 className="font-heading font-medium">{t.checkInboxTitle}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {format(t.checkInbox, { email: pendingEmail })}
          </p>
        </div>
        <ResendVerificationButton email={pendingEmail} />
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
          id="register-name"
          label={t.name}
          autoComplete="name"
          placeholder="Ada Lovelace"
          error={errors.name?.message}
          {...register('name')}
        />
        <FormField
          id="register-email"
          label={t.email}
          type="email"
          autoComplete="email"
          placeholder={t.emailPlaceholder}
          error={errors.email?.message}
          {...register('email')}
        />
        <FormField
          id="register-password"
          label={t.password}
          type="password"
          autoComplete="new-password"
          placeholder={t.passwordPlaceholder}
          error={errors.password?.message}
          {...register('password')}
        />
        <FormField
          id="register-confirm"
          label={t.confirmPassword}
          type="password"
          autoComplete="new-password"
          placeholder={t.repeatPassword}
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Captcha ref={captcha} />

        <FormError>{formError}</FormError>

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? t.creatingAccount : t.createAccount}
        </Button>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        {t.hasAccount}{' '}
        <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
          {messages.common.signIn}
        </Link>
      </p>
    </div>
  );
}
