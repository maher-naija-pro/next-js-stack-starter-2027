'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { AppError } from '@/lib/api-error';
import { deleteDocument } from '@/lib/files';
import { createAction } from '@/lib/safe-action';
import { getWorkspace } from '@/lib/workspace';

export const deleteFileAction = createAction(
  { schema: z.object({ id: z.uuid() }), requireAuth: true, name: 'deleteFile' },
  async ({ id }, { session }) => {
    if (!(await deleteDocument(await getWorkspace(session), id))) {
      throw new AppError('File not found', 404, 'NOT_FOUND');
    }
    revalidatePath('/files');
  },
);
