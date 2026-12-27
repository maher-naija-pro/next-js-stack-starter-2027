import Papa from 'papaparse';
import { z } from 'zod';

import { ITEM_STATUSES } from '@/lib/item-status';

export const MAX_IMPORT_ROWS = 500;

const rowSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional(),
  status: z
    .string()
    .trim()
    .toUpperCase()
    .transform((value) => value || undefined)
    .pipe(z.enum(ITEM_STATUSES).optional())
    .optional(),
});

export type ImportRow = z.infer<typeof rowSchema>;

export type ParsedCsv =
  | { ok: true; rows: ImportRow[]; invalid: number }
  | { ok: false; reason: 'unreadable' | 'tooLarge' };

/** Parses an uploaded CSV. Invalid rows are counted, not imported. */
export function parseItemsCsv(text: string): ParsedCsv {
  const { data, meta } = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.trim().toLowerCase(),
  });
  if (!meta.fields?.includes('title')) return { ok: false, reason: 'unreadable' };
  if (data.length > MAX_IMPORT_ROWS) return { ok: false, reason: 'tooLarge' };

  const rows = data.flatMap((row) => {
    const parsed = rowSchema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
  return { ok: true, rows, invalid: data.length - rows.length };
}

export function toItemsCsv(
  items: Array<{ title: string; description: string | null; status: string; createdAt: Date }>,
): string {
  return Papa.unparse(
    items.map((item) => ({
      title: item.title,
      description: item.description ?? '',
      status: item.status,
      createdAt: item.createdAt.toISOString(),
    })),
    // Cells starting with = + - @ would be executed as formulas by Excel.
    { escapeFormulae: true, columns: ['title', 'description', 'status', 'createdAt'] },
  );
}
