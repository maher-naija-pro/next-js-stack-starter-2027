import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
__textareaImport__
import type { __Model__ } from '@/generated/prisma/client';
import type { Locale } from '@/i18n';
import { save } from './actions';
import { copy } from './messages';

export function Editor({ locale, row }: { locale: Locale; row?: __Model__ }) {
  const t = copy[locale];
  const prefix = row?.id ?? 'new';
  return (
    <form action={save} aria-label={row ? t.edit : t.add} className="grid gap-3 rounded-lg border p-4">
      {row && <input type="hidden" name="id" value={row.id} />}
      __controls__
      <div className="flex gap-2">
        <Button>{row ? t.save : t.add}</Button>
        {row && <Button name="delete" value="1" variant="outline" formNoValidate>{t.remove}</Button>}
      </div>
    </form>
  );
}
