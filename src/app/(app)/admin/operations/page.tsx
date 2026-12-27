import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getServerMessages } from '@/i18n/server';
import { requireRole } from '@/lib/auth-server';
import { diagnostics } from '@/lib/diagnostics';
import { prisma } from '@/lib/prisma';

async function maintenance(data: FormData) {
  'use server';
  await requireRole('admin');
  if (data.get('stop')) await prisma.maintenance.deleteMany({ where: { id: 1 } });
  else {
    const message = z.string().trim().min(1).max(500).parse(data.get('message'));
    const minutes = z.coerce.number().int().min(1).max(10080).parse(data.get('minutes'));
    const state = { message, until: new Date(Date.now() + minutes * 60000) };
    await prisma.maintenance.upsert({
      where: { id: 1 },
      create: { id: 1, ...state },
      update: state,
    });
  }
  revalidatePath('/admin/operations');
}

export default async function Operations() {
  await requireRole('admin');
  const [{ locale }, state, checks] = await Promise.all([
    getServerMessages(),
    prisma.maintenance.findUnique({ where: { id: 1 } }),
    diagnostics(),
  ]);
  const fr = locale === 'fr';
  return (
    <div className="space-y-6">
      <section className="space-y-3 rounded-lg border p-5">
        <h2 className="text-xl font-semibold">Maintenance</h2>
        {state && state.until > new Date() && (
          <form action={maintenance} className="space-y-2">
            <p>
              {state.message} · {state.until.toLocaleString(locale)}
            </p>
            <Button name="stop" value="1">
              {fr ? 'Désactiver' : 'Disable'}
            </Button>
          </form>
        )}
        <form action={maintenance} className="space-y-3">
          <label htmlFor="field-message">
            Message
            <Input
              id="field-message"
              name="message"
              required
              maxLength={500}
              defaultValue={state?.message}
            />
          </label>
          <label htmlFor="field-minutes">
            {fr ? 'Durée (minutes)' : 'Duration (minutes)'}
            <Input
              id="field-minutes"
              type="number"
              name="minutes"
              defaultValue={30}
              min={1}
              max={10080}
              required
            />
          </label>
          <Button variant="outline">{fr ? 'Activer ou prolonger' : 'Enable or extend'}</Button>
        </form>
      </section>
      <h2 className="text-xl font-semibold">Diagnostics</h2>
      <div className="overflow-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              <th>Service</th>
              <th>{fr ? 'État' : 'Status'}</th>
              <th>ms</th>
              <th>{fr ? 'Dernier échec' : 'Last failure'}</th>
            </tr>
          </thead>
          <tbody>
            {checks.map((c) => (
              <tr className="border-t" key={c.name}>
                <td className="py-3">{c.name}</td>
                <td>{c.status}</td>
                <td>{c.ms ?? '—'}</td>
                <td>
                  {c.failure
                    ? `${c.failure.failedAt.toLocaleString(locale)} · ${c.failure.reason}`
                    : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
