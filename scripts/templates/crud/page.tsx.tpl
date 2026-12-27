import Link from 'next/link';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {getServerMessages} from '@/i18n/server';
import {requireAuth} from '@/lib/auth-server';
import {list} from '@/lib/__slug__';
import {Editor} from './form';
import {copy} from './messages';

export default async function Page({searchParams}:{searchParams:Promise<{page?:string;q?:string}>}){
  const {user}=await requireAuth('/__slug__');
  const {locale}=await getServerMessages();
  const t=copy[locale];
  const {rows,q,page,total}=await list(user.id,new URLSearchParams(await searchParams));
  const link=(n:number)=>`/__slug__?q=${encodeURIComponent(q)}&page=${n}`;
  return <section className="space-y-4">
    <h1 className="text-2xl font-semibold">__title__</h1>
    <Editor locale={locale}/>
    <form className="flex gap-2"><Input name="q" defaultValue={q} aria-label={t.search}/><Button variant="outline">{t.search}</Button></form>
    <table className="w-full">
      <thead><tr><th className="text-left">{t.name} ({total})</th></tr></thead>
      <tbody>{rows.map(row=><tr key={row.id}><td className="py-2"><Editor key={row.updatedAt.toISOString()} row={row} locale={locale}/></td></tr>)}</tbody>
    </table>
    <nav className="flex gap-4">
      {page>1 && <Link href={link(page-1)}>{t.prev}</Link>}
      {page*20<total && <Link href={link(page+1)}>{t.next}</Link>}
    </nav>
  </section>;
}
