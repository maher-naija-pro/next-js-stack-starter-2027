'use client';

import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useDeferredValue, useEffect, useState } from 'react';
import { setLocaleAction } from '@/app/actions/locale';
import { NAV_ITEMS } from '@/components/app-shell/sidebar-nav';
import { ItemStatusBadge } from '@/components/dashboard/item-status-badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { isRouteEnabled } from '@/config/modules';
import { format } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';
import type { ItemStatus } from '@/lib/item-status';

type SearchResponse = {
  results: Array<{ id: string; title: string; description: string | null; status: ItemStatus }>;
};

export function SearchDialog({
  isAdmin,
  canCreate,
  scope,
}: {
  isAdmin: boolean;
  canCreate: boolean;
  scope: string;
}) {
  const router = useRouter();
  const { messages, locale } = useI18n();
  const { setTheme, resolvedTheme } = useTheme();
  const [recent, setRecent] = useState<string[]>([]);
  const storageKey = `commands:${scope}`;
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(storageKey) ?? '[]');
      if (Array.isArray(saved)) setRecent(saved.filter((s) => typeof s === 'string').slice(0, 5));
    } catch {
      setRecent([]);
    }
  }, [storageKey]);
  const t = messages.search;
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const query = useDeferredValue(input.trim());

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const { data, isFetching } = useQuery({
    queryKey: ['search', scope, query],
    enabled: open && query.length >= 2,
    // The query function receives a signal: a new keystroke cancels the previous request.
    queryFn: async ({ signal }): Promise<SearchResponse> => {
      const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal });
      if (!response.ok) throw new Error('Search failed');
      return response.json();
    },
  });

  const go = (href: string) => {
    setOpen(false);
    setInput('');
    router.push(href);
  };
  const handleSelect = (title: string) => {
    const next = [title, ...recent.filter((value) => value !== title)].slice(0, 5);
    setRecent(next);
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* Storage is optional. */
    }
    go(`/dashboard?q=${encodeURIComponent(title)}`);
  };
  const switchLocale = async () => {
    setOpen(false);
    await setLocaleAction(locale === 'fr' ? 'en' : 'fr');
    router.refresh();
  };
  const signOut = async () => {
    await authClient.signOut();
    // Full reload: drops the data of this user cached in memory.
    window.location.assign('/');
  };
  const commands = [
    ...(canCreate ? [{ name: messages.dashboard.newItem, run: () => go('/dashboard?new=1') }] : []),
    ...(isRouteEnabled('/support')
      ? [
          {
            name: locale === 'fr' ? 'Nouveau ticket' : 'New ticket',
            run: () => go('/support?new=1'),
          },
        ]
      : []),
    ...NAV_ITEMS.filter(
      (item) => isRouteEnabled(item.href) && (isAdmin || !('adminOnly' in item)),
    ).map((item) => ({ name: messages.common[item.label], run: () => go(item.href) })),
    {
      name: locale === 'fr' ? 'Changer de thème' : 'Toggle theme',
      run: () => {
        setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
        setOpen(false);
      },
    },
    {
      name: locale === 'fr' ? 'Actualiser' : 'Refresh',
      run: () => {
        router.refresh();
        setOpen(false);
      },
    },
    { name: locale === 'fr' ? 'Switch to English' : 'Passer en français', run: switchLocale },
    { name: messages.common.signOut, run: signOut },
  ].filter((c) => c.name.toLowerCase().includes(input.trim().toLowerCase()));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="text-muted-foreground">
          <Search />
          <span className="sr-only lg:not-sr-only">{t.open}</span>
          <span aria-hidden="true" className="hidden font-mono text-[10px] lg:inline">
            ⌘K
          </span>
        </Button>
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        className="top-[10%] max-h-[80vh] overflow-auto translate-y-0"
        onKeyDown={(e) => {
          if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) return;
          const options = Array.from(
            e.currentTarget.querySelectorAll<HTMLButtonElement>('[data-command]'),
          );
          if (!options.length) return;
          if (e.key === 'Enter') {
            if (e.target instanceof HTMLInputElement) {
              e.preventDefault();
              options[0].click();
            }
            return;
          }
          e.preventDefault();
          const index = e.target instanceof HTMLButtonElement ? options.indexOf(e.target) : -1;
          options[
            index < 0
              ? e.key === 'ArrowUp'
                ? options.length - 1
                : 0
              : (index + (e.key === 'ArrowUp' ? -1 : 1) + options.length) % options.length
          ].focus();
        }}
      >
        <DialogTitle>{t.title}</DialogTitle>
        <Input
          type="search"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={t.placeholder}
          aria-label={t.title}
        />
        <div className="min-h-24" aria-live="polite">
          {commands.map((c) => (
            <button
              data-command
              key={c.name}
              type="button"
              className="block w-full rounded px-2 py-1 text-left text-sm hover:bg-muted"
              onClick={c.run}
            >
              {c.name}
            </button>
          ))}
          {!query && recent.length > 0 && (
            <div className="my-2 border-t pt-2">
              <p className="px-2 text-xs text-muted-foreground">
                {locale === 'fr' ? 'Éléments récents' : 'Recent items'}
              </p>
              {recent.map((title) => (
                <button
                  data-command
                  type="button"
                  key={title}
                  className="block w-full truncate rounded px-2 py-1 text-left text-sm hover:bg-muted"
                  onClick={() => handleSelect(title)}
                >
                  {title}
                </button>
              ))}
            </div>
          )}
          {query.length < 2 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">{t.hint}</p>
          ) : !commands.length && data && data.results.length === 0 && !isFetching ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {format(t.empty, { query })}
            </p>
          ) : (
            <ul className="flex max-h-72 flex-col gap-0.5 overflow-y-auto">
              {data?.results.map((result) => (
                <li key={result.id}>
                  <button
                    data-command
                    type="button"
                    onClick={() => handleSelect(result.title)}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{result.title}</span>
                      {result.description && (
                        <span className="block truncate text-xs text-muted-foreground">
                          {result.description}
                        </span>
                      )}
                    </span>
                    <ItemStatusBadge status={result.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
