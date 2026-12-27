'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { modules } from '@/config/modules';
import { AppError } from '@/lib/api-error';
import type { AuthSession } from '@/lib/auth';
import { fileNameSchema, folderSchema, imageEditSchema } from '@/lib/file-media';
import { deleteDocument, documentWhere, saveImageCopy } from '@/lib/files';
import { requirePermission } from '@/lib/permissions';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/rate-limit';
import { createAction } from '@/lib/safe-action';
import { getWorkspace } from '@/lib/workspace';

async function filesWorkspace(session: AuthSession) {
  if (!modules.files) throw new AppError('Files disabled', 404, 'NOT_FOUND');
  const workspace = await getWorkspace(session);
  requirePermission(workspace, 'files:read');
  return workspace;
}

export const deleteFileAction = createAction(
  { schema: z.object({ id: z.uuid() }), requireAuth: true, name: 'deleteFile' },
  async ({ id }, { session }) => {
    const workspace = await filesWorkspace(session);
    requirePermission(workspace, 'files:delete');
    await deleteDocument(workspace, id);
    revalidatePath('/files');
  },
);

export const updateFileAction = createAction(
  {
    schema: z.object({ id: z.uuid(), name: fileNameSchema, folder: folderSchema }),
    requireAuth: true,
    name: 'updateFile',
  },
  async ({ id, name, folder }, { session }) => {
    const workspace = await filesWorkspace(session);
    requirePermission(workspace, 'files:update');
    const result = await prisma.storedFile.updateMany({
      where: { id, ...documentWhere(workspace) },
      data: { name, folder },
    });
    if (!result.count) throw new AppError('File not found', 404, 'NOT_FOUND');
    revalidatePath('/files');
  },
);

export const editImageAction = createAction(
  { schema: imageEditSchema, requireAuth: true, name: 'editImage' },
  async (edit, { session }) => {
    const workspace = await filesWorkspace(session);
    requirePermission(workspace, 'files:update');
    requirePermission(workspace, 'files:create');
    const limit = await checkRateLimit(`image-edit:${workspace.userId}`);
    if (!limit.allowed) throw new AppError('Too many requests', 429, 'TOO_MANY_REQUESTS');
    const copy = await saveImageCopy(workspace, edit);
    revalidatePath('/files');
    return { name: copy.name, size: copy.size };
  },
);
