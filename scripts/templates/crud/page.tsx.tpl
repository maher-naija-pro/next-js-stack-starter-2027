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
    <div className="overflow-x-auto"><table className="w-full text-sm">
      <caption className="text-left text-sm text-muted-foreground">Total: {total}</caption>
      <thead><tr className="text-left">__headers__<th className="p-2">{t.edit}</th></tr></thead>
      <tbody>{rows.map(row=><tr key={row.id} className="border-t align-top">__cells__<td className="p-2"><details key={row.updatedAt.toISOString()}><summary className="cursor-pointer">{t.edit}</summary><Editor row={row} locale={locale}/></details></td></tr>)}</tbody>
    </table></div>
    <nav className="flex gap-4">
      {page>1 && <Link href={link(page-1)}>{t.prev}</Link>}
      {page*20<total && <Link href={link(page+1)}>{t.next}</Link>}
    </nav>
  </section>;
}
