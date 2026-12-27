'use client';

import { Download, Trash2, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { deleteFileAction } from '@/app/(app)/files/actions';
import { createDataColumns, DataTable } from '@/components/data-table';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { format, formatDate, translateError } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { uploadFile } from '@/lib/upload-file';

type FileRow = { id: string; name: string; size: number; createdAt: Date; author: string | null };

const column = createDataColumns<FileRow>();

function formatSize(bytes: number, locale: string): string {
  const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte'];
  const index = Math.min(units.length - 1, Math.floor(Math.log10(Math.max(bytes, 1)) / 3));
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: units[index],
    unitDisplay: 'short',
    maximumFractionDigits: 1,
  }).format(bytes / 1000 ** index);
}

export function FilesManager({
  files,
  maxUploadMb,
  ...table
}: {
  files: FileRow[];
  maxUploadMb: number;
  total: number;
  sort: string;
  order: 'asc' | 'desc';
  page: number;
}) {
  const router = useRouter();
  const { locale, messages } = useI18n();
  const t = messages.files;
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleUpload = async (file: File) => {
    setUploading(true);
    const error =
      file.size > maxUploadMb * 1024 * 1024
        ? { code: 'FILE_TOO_LARGE' }
        : await uploadFile('/api/files', file);
    setUploading(false);
    if (error) {
      toast.error(translateError(messages, error));
      return;
    }
    toast.success(t.uploaded);
    router.refresh();
  };

  const columns = useMemo(() => {
    const remove = (id: string) => {
      startTransition(async () => {
        const result = await deleteFileAction({ id });
        if (!result.ok) toast.error(result.error);
        else toast.success(t.deleted);
      });
    };
    return column.columns([
      column.accessor('name', {
        header: messages.common.name,
        cell: (cell) => <span className="font-medium break-all">{cell.getValue()}</span>,
      }),
      column.accessor('size', {
        header: t.size,
        cell: (cell) => (
          <span className="whitespace-nowrap">{formatSize(cell.getValue(), locale)}</span>
        ),
      }),
      column.accessor('author', {
        header: t.addedBy,
        enableSorting: false,
        cell: (cell) => cell.getValue() ?? messages.common.deletedUser,
      }),
      column.accessor('createdAt', {
        header: t.addedAt,
        cell: (cell) => (
          <span className="text-xs whitespace-nowrap text-muted-foreground">
            {formatDate(cell.getValue(), locale)}
          </span>
        ),
      }),
      column.display({
        id: 'actions',
        header: () => <span className="sr-only">{messages.table.actions}</span>,
        cell: ({ row: { original: file } }) => (
          <div className="flex justify-end gap-1">
            <Button asChild size="icon-sm" variant="ghost">
              <a
                href={`/api/files/${file.id}`}
                download
                aria-label={format(t.download, { name: file.name })}
              >
                <Download />
              </a>
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              disabled={isPending}
              aria-label={format(t.remove, { name: file.name })}
              onClick={() => remove(file.id)}
            >
              <Trash2 />
            </Button>
          </div>
        ),
      }),
    ]);
  }, [t, messages, locale, isPending]);

  return (
    <Card>
      <CardContent>
        <DataTable
          columns={columns}
          data={files}
          {...table}
          toolbar={
            <>
              <span className="text-xs text-muted-foreground">
                {format(t.uploadHint, { max: maxUploadMb })}
              </span>
              <input
                ref={input}
                type="file"
                className="sr-only"
                tabIndex={-1}
                aria-label={t.upload}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void handleUpload(file);
                  event.target.value = '';
                }}
              />
              <Button size="sm" disabled={uploading} onClick={() => input.current?.click()}>
                <Upload />
                {uploading ? t.uploading : t.upload}
              </Button>
            </>
          }
        />
      </CardContent>
    </Card>
  );
}
