'use client';

import { useRouter } from 'next/navigation';
import { useRef, useTransition } from 'react';
import { toast } from 'sonner';
import {
  createTicketAction,
  manageTicketAction,
  replyToTicketAction,
  setTicketClosedAction,
  staffReplyAction,
} from '@/app/(app)/support/actions';
import { supportCopy } from '@/components/support/copy';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { SupportPriority, SupportStatus } from '@/generated/prisma/enums';
import { useI18n } from '@/i18n/client';
import {
  ACCEPT_ATTACHMENTS,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
  MAX_BODY,
  MAX_SUBJECT,
} from '@/lib/support';

type Ticket = { id: string; priority: SupportPriority; status: SupportStatus; updatedAt: Date };
export function TicketEditor({ ticket, staff = false }: { ticket?: Ticket; staff?: boolean }) {
  const router = useRouter();
  const { locale } = useI18n();
  const t = supportCopy[locale];
  const form = useRef<HTMLFormElement>(null);
  const [busy, start] = useTransition();
  const closed = ticket?.status === 'CLOSED';
  const priority = (
    <label>
      {t.priority}{' '}
      <select
        name="priority"
        className="rounded border p-2"
        defaultValue={ticket?.priority ?? 'NORMAL'}
      >
        {Object.entries(t.priorities).map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="space-y-4">
      {ticket &&
        (staff ? (
          <form
            className="flex flex-wrap items-center gap-3"
            action={(data) =>
              start(async () => {
                const result = await manageTicketAction({
                  id: ticket.id,
                  updatedAt: ticket.updatedAt,
                  priority: data.get('priority') as SupportPriority,
                  status: data.get('status') as SupportStatus,
                });
                if (!result.ok) toast.error(result.error);
                else if (!result.data.updated) toast.error(t.stale);
                else toast.success(t.saved);
                router.refresh();
              })
            }
          >
            {priority}
            <label>
              {t.status}{' '}
              <select name="status" className="rounded border p-2" defaultValue={ticket.status}>
                {Object.entries(t.statuses).map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
            <Button disabled={busy}>{t.save}</Button>
          </form>
        ) : (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() =>
              start(async () => {
                const result = await setTicketClosedAction({ id: ticket.id, closed: !closed });
                if (!result.ok) toast.error(result.error);
                router.refresh();
              })
            }
          >
            {closed ? t.reopen : t.close}
          </Button>
        ))}
      {!closed && (
        <form
          ref={form}
          className="grid gap-3 rounded-lg border p-4"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            start(async () => {
              const files = data
                .getAll('files')
                .filter((f): f is File => f instanceof File && !!f.name);
              if (
                files.length > MAX_ATTACHMENTS ||
                files.reduce((n, f) => n + f.size, 0) > MAX_ATTACHMENT_BYTES
              ) {
                toast.error(t.invalid);
                return;
              }
              const attachments = await Promise.all(
                files.map(async (file) => ({
                  name: file.name,
                  content: new Uint8Array(await file.arrayBuffer()),
                })),
              );
              const message = { body: String(data.get('body')), attachments };
              if (!ticket) {
                const result = await createTicketAction({
                  ...message,
                  subject: String(data.get('subject')),
                  priority: data.get('priority') as SupportPriority,
                });
                if (!result.ok) {
                  toast.error(result.fieldErrors?.attachments ? t.invalid : result.error);
                  return;
                }
                router.push(`/support?id=${result.data.id}`);
              } else {
                const result = await (staff ? staffReplyAction : replyToTicketAction)({
                  ...message,
                  id: ticket.id,
                });
                if (!result.ok) {
                  toast.error(result.fieldErrors?.attachments ? t.invalid : result.error);
                  return;
                }
                router.refresh();
              }
              form.current?.reset();
            });
          }}
        >
          {!ticket && (
            <>
              <label htmlFor="field-subject">
                {t.subject}
                <Input id="field-subject" name="subject" maxLength={MAX_SUBJECT} required />
              </label>
              {priority}
            </>
          )}
          <label htmlFor="field-body">
            {t.message}
            <Textarea
              id="field-body"
              name="body"
              required
              maxLength={MAX_BODY}
              placeholder={t.hint}
            />
          </label>
          <label htmlFor="field-files">
            {t.attachments}
            <Input id="field-files" type="file" multiple name="files" accept={ACCEPT_ATTACHMENTS} />
          </label>
          <p className="text-xs text-muted-foreground">{t.limits}</p>
          <Button disabled={busy}>{!ticket ? t.submit : staff ? t.staffReply : t.reply}</Button>
        </form>
      )}
    </div>
  );
}
