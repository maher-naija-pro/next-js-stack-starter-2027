'use client';

import { parseAsStringLiteral, useQueryState } from 'nuqs';

import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n/client';

const TABS = ['overview', 'settings'] as const;

export function TabFilter() {
  const t = useI18n().messages.demo;
  const [tab, setTab] = useQueryState('tab', parseAsStringLiteral(TABS).withDefault('overview'));

  return (
    <div className="flex gap-2">
      {TABS.map((value) => (
        <Button
          key={value}
          variant={tab === value ? 'default' : 'outline'}
          onClick={() => setTab(value)}
        >
          {t[value]}
        </Button>
      ))}
    </div>
  );
}
