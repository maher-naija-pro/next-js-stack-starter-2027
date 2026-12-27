'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';

import { FormField } from '@/components/form-field';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { translateError } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';
import { createProfileSchema } from '@/lib/form-schemas';
import { uploadFile } from '@/lib/upload-file';

type ProfileValues = z.infer<ReturnType<typeof createProfileSchema>>;

export function ProfilePanel({
  user,
}: {
  user: { name: string; email: string; image: string | null };
}) {
  const router = useRouter();
  const { messages } = useI18n();
  const t = messages.settings;
  const schema = useMemo(() => createProfileSchema(messages.validation), [messages]);
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileValues>({ resolver: zodResolver(schema), defaultValues: { name: user.name } });

  const onSubmit = async (values: ProfileValues) => {
    const { error } = await authClient.updateUser({ name: values.name });
    if (error) {
      toast.error(translateError(messages, error));
      return;
    }
    toast.success(t.profileUpdated);
    router.refresh();
  };

  const changeAvatar = async (file: File | null) => {
    setUploading(true);
    const error = await uploadFile('/api/account/avatar', file);
    setUploading(false);
    if (error) {
      toast.error(translateError(messages, error));
      return;
    }
    toast.success(t.avatarUpdated);
    router.refresh();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.profileTitle}</CardTitle>
        <CardDescription>{t.profileDescription}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="flex items-center gap-4">
          <Avatar className="size-16">
            {user.image && <AvatarImage src={user.image} alt={t.avatar} />}
            <AvatarFallback>{user.name.slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            aria-label={t.avatar}
            className="sr-only"
            tabIndex={-1}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void changeAvatar(file);
              event.target.value = '';
            }}
          />
          <Button
            size="sm"
            variant="outline"
            disabled={uploading}
            onClick={() => fileInput.current?.click()}
          >
            {t.avatarChange}
          </Button>
          {user.image && (
            <Button
              size="sm"
              variant="ghost"
              disabled={uploading}
              onClick={() => void changeAvatar(null)}
            >
              {t.avatarRemove}
            </Button>
          )}
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="flex max-w-md flex-col gap-4" noValidate>
          <FormField id="settings-email" label={messages.auth.email} value={user.email} disabled />
          <FormField
            id="settings-name"
            label={messages.auth.name}
            error={errors.name?.message}
            {...register('name')}
          />
          <Button type="submit" className="w-fit" disabled={isSubmitting}>
            {isSubmitting ? messages.common.saving : messages.common.save}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
