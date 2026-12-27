import { z } from 'zod';

import { SupportPriority, SupportStatus } from '@/generated/prisma/enums';

// Leave room for message text and multipart overhead under Next's 1 MB action limit.
export const MAX_ATTACHMENT_BYTES = 768 * 1024;
export const MAX_ATTACHMENTS = 3;
export const MAX_SUBJECT = 160;
export const MAX_BODY = 8000;
export const ACCEPT_ATTACHMENTS = '.jpg,.jpeg,.png,.pdf,.txt';

function matchesFormat(name: string, content: Uint8Array) {
  const startsWith = (...signature: number[]) => signature.every((b, i) => content[i] === b);
  switch (name.split('.').pop()?.toLowerCase()) {
    case 'png':
      return startsWith(137, 80, 78, 71, 13, 10, 26, 10);
    case 'jpg':
    case 'jpeg':
      return startsWith(255, 216, 255);
    case 'pdf':
      return startsWith(37, 80, 68, 70, 45);
    case 'txt':
      try {
        return !new TextDecoder('utf-8', { fatal: true }).decode(content).includes('\0');
      } catch {
        return false;
      }
    default:
      return false;
  }
}

const attachment = z.object({
  name: z
    .string()
    .trim()
    .max(160)
    .regex(/^[\p{L}\p{N}_-][\p{L}\p{M}\p{N} ()_.-]*\.[a-z]+$/iu),
  content: z.instanceof(Uint8Array),
});

const message = z.object({
  body: z
    .string()
    .trim()
    .min(1)
    .max(MAX_BODY)
    .refine((value) => !value.includes('\0')),
  attachments: z
    .array(attachment)
    .max(MAX_ATTACHMENTS)
    .refine(
      (files) =>
        files.reduce((sum, file) => sum + file.content.byteLength, 0) <= MAX_ATTACHMENT_BYTES &&
        files.every(({ name, content }) => content.byteLength > 0 && matchesFormat(name, content)),
    ),
});

export const newTicketSchema = message.extend({
  subject: z
    .string()
    .trim()
    .min(1)
    .max(MAX_SUBJECT)
    .refine((value) => !value.includes('\0')),
  priority: z.enum(SupportPriority),
});
export const replySchema = message.extend({ id: z.uuid() });
export const manageTicketSchema = z.object({
  id: z.uuid(),
  status: z.enum(SupportStatus),
  priority: z.enum(SupportPriority),
  updatedAt: z.date(),
});
