import { z } from 'zod';

// Empty means root in storage. The table reserves an empty filter for "all".
export const ROOT_FILTER = '.';
export const folderSchema = z
  .string()
  .trim()
  .normalize()
  .max(80)
  .refine((name) => name !== '.' && name !== '..' && !/[/\\\p{Cc}]/u.test(name));

export const fileNameSchema = z
  .string()
  .trim()
  .normalize()
  .min(1)
  .max(200)
  .refine((name) => name !== '.' && name !== '..' && !/[/\\\p{Cc}]/u.test(name));

export function canPreview(mimeType: string) {
  return ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(mimeType);
}

// Amount trimmed from each edge, as percentages of the oriented source.
const trim = z.int().min(0).max(99);
export const imageEditSchema = z.object({
  id: z.uuid(),
  quality: z.int().min(1).max(100),
  crop: z
    .object({ left: trim, top: trim, right: trim, bottom: trim })
    .refine(({ left, right, top, bottom }) => left + right < 100 && top + bottom < 100),
});

export type ImageEdit = z.infer<typeof imageEditSchema>;
