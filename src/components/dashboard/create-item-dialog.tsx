'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';

import { createItemAction } from '@/app/(app)/dashboard/actions';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useI18n } from '@/i18n/client';
import { createItemSchema } from '@/lib/form-schemas';

type CreateValues = z.infer<ReturnType<typeof createItemSchema>>;

export function CreateItemDialog() {
  const { messages } = useI18n();
  const t = messages.dashboard;
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const requested = useSearchParams().get('new') === '1';
  // Opened from the command palette, on this page or another one.
  useEffect(() => {
    if (!requested) return;
    setOpen(true);
    router.replace(pathname);
  }, [requested, router, pathname]);
  const schema = useMemo(() => createItemSchema(messages.validation), [messages]);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateValues>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', description: '' },
  });

  const onSubmit = async (values: CreateValues) => {
    const result = await createItemAction(values);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(t.created);
    reset();
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus />
          {t.newItem}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.createTitle}</DialogTitle>
          <DialogDescription>{t.createDescription}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
          <FormField
            id="item-title"
            label={t.itemTitle}
            placeholder={t.titlePlaceholder}
            maxLength={120}
            error={errors.title?.message}
            {...register('title')}
          />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="item-desc">{t.itemDescription}</Label>
            <Textarea
              id="item-desc"
              placeholder={t.descriptionPlaceholder}
              maxLength={500}
              {...register('description')}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {messages.common.cancel}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? messages.common.creating : messages.common.create}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
