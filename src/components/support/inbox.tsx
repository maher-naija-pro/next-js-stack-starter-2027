import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { PageHeader } from '@/components/page-header';
import { supportCopy } from '@/components/support/copy';
import { TicketEditor } from '@/components/support/editor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getServerMessages } from '@/i18n/server';
import { isSupportStaff, requireAuth, requireRole } from '@/lib/auth-server';
import { prisma } from '@/lib/prisma';

export type InboxProps = {
  searchParams: Promise<{ id?: string; q?: string; page?: string; new?: string }>;
};

export async function Inbox({ searchParams, staff = false }: InboxProps & { staff?: boolean }) {
  const session = staff ? await requireRole('support') : await requireAuth('/support');
  const { locale } = await getServerMessages();
  const t = supportCopy[locale];
  const path = staff ? '/admin/support' : '/support';
  const scope = staff ? {} : { userId: session.user.id };
  const params = await searchParams;
  const page = z.coerce.number().int().min(1).max(100000).catch(1).parse(params.page);
  const limit = { take: 21, skip: (page - 1) * 20 };
  if (params.id) {
    if (!z.uuid().safeParse(params.id).success) notFound();
    const ticket = await prisma.supportTicket.findFirst({
      where: { ...scope, id: params.id },
      include: {
        user: { select: { email: true } },
        messages: {
          ...limit,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          include: { attachments: { select: { id: true, name: true } } },
        },
      },
    });
    if (!ticket) notFound();
    return (
      <section className="space-y-4">
        <Link className="underline" href={path}>
          ← {staff ? t.queue : t.myTickets}
        </Link>
        <PageHeader
          title={ticket.subject}
          description={`${ticket.user.email} · ${t.statuses[ticket.status]} · ${t.priorities[ticket.priority]}`}
        />
        {ticket.messages.length > 20 && (
          <Link href={`${path}?id=${ticket.id}&page=${page + 1}`}>{t.older}</Link>
        )}
        {ticket.messages
          .slice(0, 20)
          .reverse()
          .map((m) => (
            <article key={m.id} className="rounded-lg border p-4">
              <h2 className="font-medium">
                {m.fromSupport ? t.team : staff ? ticket.user.email : t.you} ·{' '}
                {m.createdAt.toLocaleString(locale)}
              </h2>
              <p className="my-2 whitespace-pre-wrap break-words">{m.body}</p>
              {m.attachments.map((file) => (
                <a
                  key={file.id}
                  className="block underline"
                  download
                  href={`/api/support/attachments/${file.id}`}
                >
                  {file.name}
                </a>
              ))}
            </article>
          ))}
        {page > 1 && <Link href={`${path}?id=${ticket.id}&page=${page - 1}`}>{t.newer}</Link>}
        <TicketEditor
          key={ticket.updatedAt.toISOString()}
          staff={staff}
          ticket={{
            id: ticket.id,
            status: ticket.status,
            updatedAt: ticket.updatedAt,
            priority: ticket.priority,
          }}
        />
      </section>
    );
  }
  const q = z.string().trim().max(160).catch('').parse(params.q);
  const match = { contains: q, mode: 'insensitive' as const };
  const tickets = await prisma.supportTicket.findMany({
    where: { ...scope, OR: [{ subject: match }, ...(staff ? [{ user: { email: match } }] : [])] },
    ...limit,
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    include: { user: { select: { email: true } } },
  });
  return (
    <section className="space-y-5">
      <PageHeader
        title={staff ? t.queue : t.title}
        description={staff ? t.queueDescription : t.description}
      />
      {!staff && isSupportStaff(session.user) && (
        <Link className="underline" href="/admin/support">
          {t.queue} →
        </Link>
      )}
      {!staff && (
        <details key={params.new} open={params.new === '1'}>
          <summary className="cursor-pointer font-semibold">{t.create}</summary>
          <TicketEditor />
        </details>
      )}
      <form className="flex gap-2">
        <Input
          type="search"
          name="q"
          defaultValue={q}
          aria-label={locale === 'fr' ? 'Rechercher un ticket' : 'Search tickets'}
          maxLength={160}
        />
        <Button>{locale === 'fr' ? 'Rechercher' : 'Search'}</Button>
      </form>
      {tickets.slice(0, 20).map((ticket) => (
        <Link
          key={ticket.id}
          className="block rounded-lg border p-4 hover:bg-muted"
          href={`${path}?id=${ticket.id}`}
        >
          <strong>{ticket.subject}</strong>
          <p className="text-sm text-muted-foreground">
            {staff && `${ticket.user.email} · `}
            {t.statuses[ticket.status]} · {t.priorities[ticket.priority]} ·{' '}
            {ticket.updatedAt.toLocaleString(locale)}
          </p>
        </Link>
      ))}
      {!tickets.length && <p>{locale === 'fr' ? 'Aucun ticket' : 'No tickets'}</p>}
      {page > 1 && (
        <Link href={`${path}?q=${encodeURIComponent(q)}&page=${page - 1}`}>← {page - 1}</Link>
      )}
      {tickets.length > 20 && (
        <Link href={`${path}?q=${encodeURIComponent(q)}&page=${page + 1}`}>{page + 1} →</Link>
      )}
    </section>
  );
}
