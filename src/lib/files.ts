import { randomUUID } from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';

import type { Prisma, StoredFile } from '@/generated/prisma/client';
import { AppError } from '@/lib/api-error';
import { env } from '@/lib/env';
import { canPreview, type ImageEdit, ROOT_FILTER } from '@/lib/file-media';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { deleteObject, getObjectStream, putObject } from '@/lib/storage';
import { type Workspace, workspaceOwner, workspaceWhere } from '@/lib/workspace';

export const AVATAR_PATH = '/api/avatars/';

export function getMaxUploadMb(): number {
  return Number(env.MAX_UPLOAD_MB ?? 10);
}

/** Reads the `file` field of a multipart request, refusing oversized bodies early. */
export async function readUpload(request: Request): Promise<File> {
  const maxBytes = getMaxUploadMb() * 1024 * 1024;
  const tooLarge = new AppError('File too large', 413, 'FILE_TOO_LARGE');
  // The multipart envelope adds a little to the size of the file itself.
  if (Number(request.headers.get('content-length') ?? 0) > maxBytes + 10_000) throw tooLarge;

  const file = (await request.formData()).get('file');
  if (!(file instanceof File) || file.size === 0) {
    throw new AppError('Missing file', 400, 'BAD_REQUEST');
  }
  if (file.size > maxBytes) throw tooLarge;
  return file;
}

async function store(
  data: Pick<StoredFile, 'kind' | 'name' | 'mimeType' | 'userId' | 'organizationId'> & {
    folder?: string;
  },
  body: Buffer,
) {
  const key = `${data.kind.toLowerCase()}/${randomUUID()}`;
  await putObject(key, body);
  try {
    return await prisma.storedFile.create({ data: { ...data, key, size: body.length } });
  } catch (error) {
    await deleteObject(key);
    throw error;
  }
}

export async function createDocument(workspace: Workspace, file: File, folder = '') {
  return store(
    {
      kind: 'DOCUMENT',
      folder,
      name: path.basename(file.name).slice(0, 200) || 'file',
      mimeType: file.type.slice(0, 100) || 'application/octet-stream',
      ...workspaceOwner(workspace),
    },
    Buffer.from(await file.arrayBuffer()),
  );
}

export function documentWhere(workspace: Workspace, q = '', filter: string | null = null) {
  // PostgreSQL ILIKE treats %, _ and \ specially. Search for literal input.
  const search = { contains: q.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
  return {
    ...workspaceWhere(workspace),
    kind: 'DOCUMENT' as const,
    deletedAt: null,
    ...(filter ? { folder: filter === ROOT_FILTER ? '' : filter } : {}),
    ...(q ? { OR: [{ name: search }, { folder: search }, { mimeType: search }] } : {}),
  };
}

export async function getDocument(workspace: Workspace, id: string) {
  const file = await prisma.storedFile.findFirst({
    where: { id, ...documentWhere(workspace) },
  });
  if (!file) throw new AppError('File not found', 404, 'NOT_FOUND');
  return file;
}

/** Moves a file to the trash. */
export async function deleteDocument(workspace: Workspace, id: string) {
  const { count } = await prisma.storedFile.updateMany({
    where: { id, ...documentWhere(workspace) },
    data: { deletedAt: new Date() },
  });
  if (!count) throw new AppError('File not found', 404, 'NOT_FOUND');
}

/** Permanently deletes the matching files of the trash, then their content. */
export async function purgeDocuments(
  where: Prisma.StoredFileWhereInput & { deletedAt: Prisma.DateTimeNullableFilter },
): Promise<number> {
  const files = await prisma.storedFile.findMany({ where, select: { id: true, key: true } });
  let purged = 0;
  for (const { id, key } of files) {
    // Checked again: the file may have been restored in the meantime.
    const { count } = await prisma.storedFile.deleteMany({ where: { AND: [where, { id }] } });
    if (!count) continue;
    purged += 1;
    await deleteObject(key).catch((error) =>
      logger.error({ err: error, key }, 'Could not delete stored file'),
    );
  }
  return purged;
}

/** Never serve user-supplied bytes inline. Preview and copy both decode a single frame. */
async function renderImage(file: StoredFile, edit?: ImageEdit) {
  const invalid = new AppError('Unsupported image', 400, 'INVALID_IMAGE');
  if (!canPreview(file.mimeType)) throw invalid;
  if (file.size > getMaxUploadMb() * 1024 * 1024) {
    throw new AppError('File too large', 413, 'FILE_TOO_LARGE');
  }
  const data = await new Response(getObjectStream(file.key)).arrayBuffer();
  try {
    const image = sharp(data, { limitInputPixels: 50_000_000, pages: 1 });
    const {
      format,
      autoOrient: { width, height },
    } = await image.metadata();
    if (`image/${format}` !== file.mimeType) throw invalid;
    image.autoOrient();
    if (edit) {
      const crop = edit.crop;
      const left = Math.floor((width * crop.left) / 100);
      const top = Math.floor((height * crop.top) / 100);
      image.extract({
        left,
        top,
        width: width - left - Math.floor((width * crop.right) / 100),
        height: height - top - Math.floor((height * crop.bottom) / 100),
      });
    } else {
      image.resize(1280, 1280, { fit: 'inside', withoutEnlargement: true });
    }
    return await image.webp({ quality: edit?.quality ?? 80 }).toBuffer();
  } catch {
    throw invalid;
  }
}

export async function imagePreviewResponse(file: StoredFile) {
  const body = await renderImage(file);
  return new Response(new Uint8Array(body), {
    headers: {
      'Content-Type': 'image/webp',
      'Content-Disposition': 'inline',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function saveImageCopy(workspace: Workspace, edit: ImageEdit) {
  const source = await getDocument(workspace, edit.id);
  const body = await renderImage(source, edit);
  if (body.length > getMaxUploadMb() * 1024 * 1024) {
    throw new AppError('File too large', 413, 'FILE_TOO_LARGE');
  }
  return store(
    {
      kind: 'DOCUMENT',
      name: `${path.parse(source.name).name.slice(0, 190)}-edit.webp`,
      folder: source.folder,
      mimeType: 'image/webp',
      ...workspaceOwner(workspace),
    },
    body,
  );
}

async function deleteAvatars(userId: string, exceptId?: string) {
  const previous = await prisma.storedFile.findMany({
    where: { userId, kind: 'AVATAR', id: { not: exceptId } },
  });
  for (const file of previous) {
    await prisma.storedFile.delete({ where: { id: file.id } });
    await deleteObject(file.key);
  }
}

/** Re-encodes the picture, which also strips its metadata (GPS position…). Returns its URL. */
export async function saveAvatar(userId: string, file: File): Promise<string> {
  let body: Buffer;
  try {
    body = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000 })
      .rotate()
      .resize(256, 256, { fit: 'cover' })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    throw new AppError('Unsupported image', 400, 'INVALID_IMAGE');
  }
  const avatar = await store(
    { kind: 'AVATAR', name: 'avatar.webp', mimeType: 'image/webp', userId, organizationId: null },
    body,
  );
  const url = `${AVATAR_PATH}${avatar.id}`;
  await prisma.user.update({ where: { id: userId }, data: { image: url } });
  await deleteAvatars(userId, avatar.id);
  return url;
}

export async function removeAvatar(userId: string): Promise<void> {
  await prisma.user.update({ where: { id: userId }, data: { image: null } });
  await deleteAvatars(userId);
}

export function fileResponse(file: StoredFile, disposition: 'inline' | 'attachment'): Response {
  return new Response(getObjectStream(file.key), {
    headers: {
      'Content-Type': file.mimeType,
      'Content-Length': String(file.size),
      'Content-Disposition': `${disposition}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      'Cache-Control':
        disposition === 'inline' ? 'private, max-age=31536000, immutable' : 'private, no-store',
    },
  });
}
