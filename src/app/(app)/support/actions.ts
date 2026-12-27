'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { modules } from '@/config/modules';
import { AppError } from '@/lib/api-error';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, formRateLimiter } from '@/lib/rate-limit';
import { createAction } from '@/lib/safe-action';
import { manageTicketSchema, newTicketSchema, replySchema } from '@/lib/support';

const notFound = () => new AppError('Ticket unavailable', 404, 'NOT_FOUND');

async function guard(userId: string) {
  if (!modules.support) throw notFound();
  if (!(await checkRateLimit(`support:${userId}`, formRateLimiter)).allowed) {
    throw new AppError('Rate limit exceeded', 429, 'TOO_MANY_REQUESTS');
  }
}

function refresh(id: string) {
  for (const path of ['/support', '/admin/support']) {
    revalidatePath(path);
    revalidatePath(`${path}/${id}`);
  }
}

function messageData(
  { body, attachments }: z.infer<typeof newTicketSchema> | z.infer<typeof replySchema>,
  authorId: string,
  fromSupport: boolean,
) {
  return {
    body,
    authorId,
    fromSupport,
    attachments: {
      create: attachments.map(({ name, content }) => ({
        name,
        size: content.byteLength,
        content: Uint8Array.from(content),
      })),
    },
  };
}

export const createTicketAction = createAction(
  { schema: newTicketSchema, requireAuth: true, name: 'createTicket' },
  async (input, { session }) => {
    const userId = session.user.id;
    await guard(userId);
    const ticket = await prisma.supportTicket.create({
      data: {
        userId,
        subject: input.subject,
        priority: input.priority,
        messages: { create: messageData(input, userId, false) },
      },
      select: { id: true },
    });
    refresh(ticket.id);
    return ticket;
  },
);

// The action, never a submitted field, decides whether this is a staff response.
function replyAction(fromSupport: boolean) {
  return createAction(
    { schema: replySchema, requireAuth: true, requireSupport: fromSupport, name: 'replyToTicket' },
    async (input, { session }) => {
      const userId = session.user.id;
      await guard(userId);
      await prisma.$transaction(async (tx) => {
        // Lock the matching row before inserting, so a concurrent close cannot be bypassed.
        const { count } = await tx.supportTicket.updateMany({
          where: {
            id: input.id,
            ...(fromSupport ? {} : { userId }),
            status: { not: 'CLOSED' },
          },
          data: { status: fromSupport ? 'WAITING' : 'OPEN' },
        });
        if (!count) throw notFound();
        await tx.supportMessage.create({
          data: { ticketId: input.id, ...messageData(input, userId, fromSupport) },
          select: { id: true },
        });
      });
      refresh(input.id);
    },
  );
}

export const replyToTicketAction = replyAction(false);
export const staffReplyAction = replyAction(true);

export const setTicketClosedAction = createAction(
  {
    schema: z.object({ id: z.uuid(), closed: z.boolean() }),
    requireAuth: true,
    name: 'setTicketClosed',
  },
  async ({ id, closed }, { session }) => {
    const userId = session.user.id;
    await guard(userId);
    const { count } = await prisma.supportTicket.updateMany({
      where: { id, userId, status: closed ? { not: 'CLOSED' } : 'CLOSED' },
      data: { status: closed ? 'CLOSED' : 'OPEN' },
    });
    if (!count) throw notFound();
    refresh(id);
  },
);

export const manageTicketAction = createAction(
  { schema: manageTicketSchema, requireAuth: true, requireSupport: true, name: 'manageTicket' },
  async ({ id, status, priority, updatedAt }, { session }) => {
    await guard(session.user.id);
    const { count } = await prisma.supportTicket.updateMany({
      where: { id, updatedAt },
      data: { status, priority },
    });
    refresh(id);
    return { updated: count === 1 };
  },
);
