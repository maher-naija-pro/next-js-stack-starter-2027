import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { getMDXComponents } from '@/components/mdx';
import { modules } from '@/config/modules';
import { formatDate } from '@/i18n';
import { getServerLocale, getServerMessages } from '@/i18n/server';
import { socialMetadata } from '@/lib/social-metadata';
import { blogSource, getBlogPosts } from '@/lib/source';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  if (!modules.blog) return [];
  return getBlogPosts().map((post) => ({ slug: post.slugs[0] as string }));
}

function getPost(slug: string) {
  if (!modules.blog) notFound();
  const post = blogSource.getPage([slug]);
  if (!post) notFound();
  return post;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  const { title, description, date, author } = post.data;
  return {
    title,
    description,
    authors: [{ name: author }],
    ...socialMetadata({
      path: `/blog/${slug}`,
      title,
      description,
      published: date,
      locale: await getServerLocale(),
    }),
  };
}

export default async function BlogPostPage({ params }: Props) {
  const post = getPost((await params).slug);
  const { locale, messages } = await getServerMessages();
  const MDX = post.data.body;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
      <Link
        href="/blog"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        {messages.nav.blog}
      </Link>
      <h1 className="font-heading mt-6 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
        {post.data.title}
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">
        {formatDate(post.data.date, locale)} · {post.data.author}
      </p>
      <article className="prose mt-8 max-w-none">
        <MDX components={getMDXComponents()} />
      </article>
    </main>
  );
}
