'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useDeferredValue, useEffect, useState } from 'react';

import { ItemStatusBadge } from '@/components/dashboard/item-status-badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { format } from '@/i18n';
import { useI18n } from '@/i18n/client';
import type { ItemStatus } from '@/lib/item-status';

type SearchResponse = {
  results: Array<{ id: string; title: string; description: string | null; status: ItemStatus }>;
};

export function SearchDialog() {
  const router = useRouter();
  const { messages } = useI18n();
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
    queryKey: ['search', query],
    enabled: open && query.length >= 2,
    placeholderData: keepPreviousData,
    // The query function receives a signal: a new keystroke cancels the previous request.
    queryFn: async ({ signal }): Promise<SearchResponse> => {
      const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal });
      if (!response.ok) throw new Error('Search failed');
      return response.json();
    },
  });

  const handleSelect = (title: string) => {
    setOpen(false);
    router.push(`/dashboard?q=${encodeURIComponent(title)}`);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" aria-label={t.open} className="text-muted-foreground">
          <Search />
          <span className="hidden lg:inline">{t.open}</span>
          <kbd className="hidden font-mono text-[10px] lg:inline">⌘K</kbd>
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="top-[20%] translate-y-0">
        <DialogTitle>{t.title}</DialogTitle>
        <Input
          type="search"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={t.placeholder}
          aria-label={t.title}
        />
        <div className="min-h-24" aria-live="polite">
          {query.length < 2 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">{t.hint}</p>
          ) : data && data.results.length === 0 && !isFetching ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {format(t.empty, { query })}
            </p>
          ) : (
            <ul className="flex max-h-72 flex-col gap-0.5 overflow-y-auto">
              {data?.results.map((result) => (
                <li key={result.id}>
                  <button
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
