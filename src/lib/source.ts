import { loader } from 'fumadocs-core/source';
import { pageSchema } from 'fumadocs-core/source/schema';
import { defineCollections, defineDocs } from 'fumadocs-mdx/macro';
import { z } from 'zod';

const docs = defineDocs({ dir: 'content/docs' });

export const docsSource = loader(docs.toFumadocsSource(), { baseUrl: '/docs' });

const blog = defineCollections({
  type: 'doc',
  dir: 'content/blog',
  schema: pageSchema.extend({
    description: z.string(),
    author: z.string(),
    date: z.coerce.date(),
  }),
});

export const blogSource = loader(blog.toFumadocsSource(), { baseUrl: '/blog' });

export function getBlogPosts() {
  return blogSource.getPages().sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}
