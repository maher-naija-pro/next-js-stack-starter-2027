'use client';

import { Upload } from 'lucide-react';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { importItemsAction } from '@/app/(app)/dashboard/actions';
import { FormError, FormField } from '@/components/form-field';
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
import { format } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { MAX_IMPORT_ROWS, type ParsedCsv, parseItemsCsv } from '@/lib/item-csv';

export function ImportItemsDialog() {
  const { messages } = useI18n();
  const t = messages.dashboard;
  const [open, setOpen] = useState(false);
  const [parsed, setParsed] = useState<ParsedCsv | null>(null);
  const [isPending, startTransition] = useTransition();
  const rows = parsed?.ok ? parsed.rows : [];

  const handleImport = () => {
    startTransition(async () => {
      const result = await importItemsAction({ rows });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(format(t.imported, { count: result.data.count }));
      setOpen(false);
      setParsed(null);
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setParsed(null);
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <Upload />
          {t.import}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.importTitle}</DialogTitle>
          <DialogDescription>
            {format(t.importDescription, { max: MAX_IMPORT_ROWS })}
          </DialogDescription>
        </DialogHeader>
        <FormField
          id="import-file"
          label={t.importFile}
          type="file"
          accept=".csv,text/csv"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            setParsed(file ? parseItemsCsv(await file.text()) : null);
          }}
        />
        {parsed?.ok && (
          <p className="text-sm text-muted-foreground">
            {format(t.importReady, { valid: parsed.rows.length, invalid: parsed.invalid })}
          </p>
        )}
        {parsed && !parsed.ok && (
          <FormError>
            {parsed.reason === 'tooLarge'
              ? format(t.importTooLarge, { max: MAX_IMPORT_ROWS })
              : t.importUnreadable}
          </FormError>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            {messages.common.cancel}
          </Button>
          <Button disabled={rows.length === 0 || isPending} onClick={handleImport}>
            {format(t.importAction, { count: rows.length })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
