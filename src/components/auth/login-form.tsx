'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';

import { TwoFactorForm } from '@/components/auth/two-factor-form';
import { FormError, FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { translateError } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';
import { createLoginSchema } from '@/lib/form-schemas';
import { getSafeRedirect } from '@/lib/utils';

type LoginValues = z.infer<ReturnType<typeof createLoginSchema>>;

export function LoginForm({
  callbackUrl,
  socialProviders = [],
}: {
  callbackUrl?: string;
  socialProviders?: Array<'github' | 'google'>;
}) {
  const router = useRouter();
  const { messages } = useI18n();
  const t = messages.auth;
  const schema = useMemo(() => createLoginSchema(messages.validation), [messages]);
  const [formError, setFormError] = useState<string | null>(null);
  const [otherLoading, setOtherLoading] = useState<string | null>(null);
  const [needsTwoFactor, setNeedsTwoFactor] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  const safeCallback = getSafeRedirect(callbackUrl);

  const handleSignedIn = () => {
    toast.success(t.signedIn);
    router.push(safeCallback);
    router.refresh();
  };

  const onSubmit = async (values: LoginValues) => {
    setFormError(null);
    const { data, error } = await authClient.signIn.email({
      email: values.email,
      password: values.password,
      callbackURL: safeCallback,
    });

    if (error) {
      const message = translateError(messages, error);
      setFormError(message);
      toast.error(message);
      return;
    }
    if (data && 'twoFactorRedirect' in data) {
      setNeedsTwoFactor(true);
      return;
    }
    handleSignedIn();
  };

  const handleSocial = async (provider: 'github' | 'google') => {
    setOtherLoading(provider);
    setFormError(null);
    const { error } = await authClient.signIn.social({
      provider,
      callbackURL: safeCallback,
    });
    if (error) {
      setFormError(translateError(messages, error));
      setOtherLoading(null);
    }
  };

  const handlePasskey = async () => {
    setOtherLoading('passkey');
    setFormError(null);
    const { error } = await authClient.signIn.passkey();
    setOtherLoading(null);
    if (error) {
      setFormError(translateError(messages, error));
      return;
    }
    handleSignedIn();
  };

  if (needsTwoFactor) return <TwoFactorForm onVerified={handleSignedIn} />;

  return (
    <div className="flex flex-col gap-5">
      <form
        onSubmit={handleSubmit(onSubmit)}
        method="post"
        className="flex flex-col gap-4"
        noValidate
      >
        <FormField
          id="login-email"
          label={t.email}
          type="email"
          autoComplete="email"
          placeholder={t.emailPlaceholder}
          error={errors.email?.message}
          {...register('email')}
        />
        <FormField
          id="login-password"
          label={t.password}
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          error={errors.password?.message}
          action={
            <Link
              href="/forgot-password"
              className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {t.forgotPasswordLink}
            </Link>
          }
          {...register('password')}
        />

        <FormError>{formError}</FormError>

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? t.signingIn : messages.common.signIn}
        </Button>
      </form>

      <div className="relative flex items-center gap-3">
        <Separator className="flex-1" />
        <span className="text-xs text-muted-foreground">{t.continueWith}</span>
        <Separator className="flex-1" />
      </div>
      <Button
        type="button"
        variant="outline"
        disabled={otherLoading !== null}
        onClick={handlePasskey}
      >
        <KeyRound className="size-4" />
        {otherLoading === 'passkey' ? t.verifying : t.signInPasskey}
      </Button>
      {socialProviders.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {socialProviders.map((provider) => (
            <Button
              key={provider}
              type="button"
              variant="outline"
              disabled={otherLoading !== null}
              onClick={() => handleSocial(provider)}
              className="capitalize"
            >
              {otherLoading === provider ? t.redirecting : provider}
            </Button>
          ))}
        </div>
      )}

      <p className="text-center text-xs text-muted-foreground">
        {t.noAccount}{' '}
        <Link href="/register" className="font-medium text-foreground underline underline-offset-4">
          {messages.common.signUp}
        </Link>
      </p>
    </div>
  );
}
