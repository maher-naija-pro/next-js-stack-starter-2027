import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import type {Locale} from '@/i18n';
import {save} from './actions';
import {copy} from './messages';

export function Editor({locale,row}:{locale:Locale;row?:{id:string;name:string}}){
  const t=copy[locale];
  return <form action={save} className="flex gap-2">
    {row && <input type="hidden" name="id" value={row.id}/>}
    <Input name="name" defaultValue={row?.name} required maxLength={120} pattern=".*\S.*" aria-label={t.name}/>
    <Button>{row?t.save:t.add}</Button>
    {row && <Button name="delete" value="1" variant="outline" formNoValidate>{t.remove}</Button>}
  </form>;
}
