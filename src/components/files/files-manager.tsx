'use client';

import { Download, Trash2, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { deleteFileAction, editImageAction, updateFileAction } from '@/app/(app)/files/actions';
import { createDataColumns, DataTable } from '@/components/data-table';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { format, formatDate, translateError } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { canPreview, ROOT_FILTER } from '@/lib/file-media';
import { uploadFile } from '@/lib/upload-file';

type FileRow = {
  id: string;
  name: string;
  size: number;
  createdAt: Date;
  author: string | null;
  folder: string;
  mimeType: string;
};
type Access = { update: boolean; create: boolean; remove: boolean; export: boolean };

function MediaEditor({ file, access }: { file: FileRow; access: Access }) {
  const { locale } = useI18n();
  const fr = locale === 'fr';
  const [open, setOpen] = useState(false);
  const [busy, start] = useTransition();
  const preview = canPreview(file.mimeType);
  if (!access.update && !preview) return <span>{file.name}</span>;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="cursor-pointer break-all underline">{file.name}</DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-h-[90vh] overflow-auto">
        <DialogTitle className="break-all">{file.name}</DialogTitle>
        {preview && (
          // biome-ignore lint/performance/noImgElement: private preview requires session cookies and is already resized by Sharp.
          <img
            alt={file.name}
            className="max-h-56 w-full object-contain"
            src={`/api/files/${file.id}?preview=1`}
          />
        )}
        {access.update && (
          <form
            className="space-y-2"
            action={(data) =>
              start(async () => {
                const result = await updateFileAction({
                  id: file.id,
                  name: String(data.get('name')),
                  folder: String(data.get('folder')),
                });
                if (result.ok) setOpen(false);
                else toast.error(result.error);
              })
            }
          >
            <label htmlFor="field-name">
              {fr ? 'Nom du fichier' : 'File name'}
              <Input
                id="field-name"
                name="name"
                defaultValue={file.name}
                maxLength={200}
                required
              />
            </label>
            <label htmlFor="field-folder">
              {fr ? 'Dossier (vide = racine)' : 'Folder (empty = root)'}
              <Input id="field-folder" name="folder" defaultValue={file.folder} maxLength={80} />
            </label>
            <Button disabled={busy} variant="outline">
              {fr ? 'Renommer ou déplacer' : 'Rename or move'}
            </Button>
          </form>
        )}
        {preview && access.create && access.update && (
          <form
            className="space-y-2"
            action={(data) =>
              start(async () => {
                const num = (field: string) => Number(data.get(field));
                const result = await editImageAction({
                  id: file.id,
                  quality: num('quality'),
                  crop: {
                    left: num('left'),
                    right: num('right'),
                    top: num('top'),
                    bottom: num('bottom'),
                  },
                });
                if (result.ok) {
                  toast.success(result.data.name);
                  setOpen(false);
                } else toast.error(result.error);
              })
            }
          >
            <p>{fr ? 'Rogner les bords (%)' : 'Trim edges (%)'}</p>
            <div className="grid grid-cols-2 gap-2">
              {(['left', 'right', 'top', 'bottom'] as const).map((edge, i) => (
                <label key={edge} htmlFor={`media-${edge}`}>
                  {fr ? ['Gauche', 'Droite', 'Haut', 'Bas'][i] : edge}
                  <Input
                    id={`media-${edge}`}
                    type="number"
                    min="0"
                    max="99"
                    required
                    name={edge}
                    defaultValue="0"
                  />
                </label>
              ))}
            </div>
            <label htmlFor="field-quality">
              {fr ? 'Qualité WebP' : 'WebP quality'}
              <Input
                id="field-quality"
                type="number"
                min="1"
                max="100"
                name="quality"
                required
                defaultValue="80"
              />
            </label>
            <Button disabled={busy}>{fr ? 'Enregistrer une copie' : 'Save copy'}</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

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
  folders,
  folder,
  access,
  maxUploadMb,
  ...table
}: {
  files: FileRow[];
  folders: string[];
  folder: string | null;
  access: Access;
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
        : await uploadFile(
            folder && folder !== ROOT_FILTER
              ? `/api/files?folder=${encodeURIComponent(folder)}`
              : '/api/files',
            file,
          );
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
        cell: ({ row }) => (
          <div>
            <MediaEditor file={row.original} access={access} />
            <p className="text-xs text-muted-foreground">/{row.original.folder}</p>
          </div>
        ),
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
            {access.export && (
              <Button asChild size="icon-sm" variant="ghost">
                <a
                  href={`/api/files/${file.id}`}
                  download
                  aria-label={format(t.download, { name: file.name })}
                >
                  <Download />
                </a>
              </Button>
            )}
            {access.remove && (
              <Button
                size="icon-sm"
                variant="ghost"
                disabled={isPending}
                aria-label={format(t.remove, { name: file.name })}
                onClick={() => remove(file.id)}
              >
                <Trash2 />
              </Button>
            )}
          </div>
        ),
      }),
    ]);
  }, [t, messages, locale, isPending, access]);

  return (
    <Card>
      <CardContent>
        <DataTable
          columns={columns}
          data={files}
          {...table}
          filter={{
            label: locale === 'fr' ? 'Dossier' : 'Folder',
            options: folders.map((value) => ({
              value,
              label: value === ROOT_FILTER ? '/' : value,
            })),
          }}
          toolbar={
            access.create && (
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
            )
          }
        />
      </CardContent>
    </Card>
  );
}
