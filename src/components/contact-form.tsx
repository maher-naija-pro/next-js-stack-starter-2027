'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';

import { submitContactAction } from '@/app/actions/contact';
import { Captcha, type CaptchaHandle } from '@/components/captcha';
import { FormError, FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n/client';
import { createContactSchema } from '@/lib/form-schemas';

type ContactValues = z.infer<ReturnType<typeof createContactSchema>>;

export function ContactForm() {
  const { messages } = useI18n();
  const t = messages.contact;
  const schema = useMemo(() => createContactSchema(messages.validation), [messages]);
  const captcha = useRef<CaptchaHandle>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isSubmitSuccessful, submitCount },
  } = useForm<ContactValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '' },
  });

  // Reset after the submit settles, not inside onSubmit: since react-hook-form 7.9x a
  // reset() during submission cancels the final isSubmitSuccessful update.
  // biome-ignore lint/correctness/useExhaustiveDependencies: submitCount re-triggers the reset on every new submit
  useEffect(() => {
    if (isSubmitSuccessful) {
      reset(undefined, { keepIsSubmitSuccessful: true, keepSubmitCount: true });
    }
  }, [isSubmitSuccessful, submitCount, reset]);

  const onSubmit = async (values: ContactValues) => {
    const result = await submitContactAction({
      ...values,
      captcha: (await captcha.current?.solve()) ?? '',
    });
    if (!result.ok) {
      // A root error also marks the submission as failed for react-hook-form.
      setError('root', { message: result.error });
      toast.error(result.error);
      return;
    }
    toast.success(t.toast);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex max-w-sm flex-col gap-4">
      <FormField id="name" label={t.name} error={errors.name?.message} {...register('name')} />
      <FormField
        id="email"
        label={t.email}
        type="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <Captcha ref={captcha} />
      <FormError>{errors.root?.message}</FormError>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? t.submitting : t.submit}
      </Button>
      {isSubmitSuccessful && (
        <p data-testid="form-success" className="text-sm text-muted-foreground">
          {t.success}
        </p>
      )}
    </form>
  );
}
