import type { Metadata } from 'next';
import Link from 'next/link';

import { formatDate } from '@/i18n';
import { getServerMessages } from '@/i18n/server';
import { getBlogPosts } from '@/lib/source';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return { title: messages.nav.blog };
}

export default async function BlogPage() {
  const { locale, messages } = await getServerMessages();

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
      <h1 className="font-heading text-3xl font-semibold tracking-tight">{messages.nav.blog}</h1>
      <ul className="mt-8 divide-y divide-border">
        {getBlogPosts().map((post) => (
          <li key={post.url} className="py-6">
            <p className="text-xs text-muted-foreground">
              {formatDate(post.data.date, locale)} · {post.data.author}
            </p>
            <h2 className="font-heading mt-1 text-xl font-semibold tracking-tight">
              <Link href={post.url} className="hover:underline">
                {post.data.title}
              </Link>
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">{post.data.description}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
