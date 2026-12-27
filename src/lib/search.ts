import { Prisma } from '@/generated/prisma/client';
import { createEmbedding, isSemanticSearchEnabled } from '@/lib/embeddings';
import { env } from '@/lib/env';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import type { Workspace } from '@/lib/workspace';

export type SearchResult = {
  id: string;
  title: string;
  description: string | null;
  status: string;
};

const LIMIT = 10;
/** Cosine distance above which two texts are considered unrelated. */
const MAX_DISTANCE = 0.65;

function workspaceSql(workspace: Workspace): Prisma.Sql {
  return workspace.type === 'organization'
    ? Prisma.sql`"organizationId" = ${workspace.organizationId}`
    : Prisma.sql`"userId" = ${workspace.userId} AND "organizationId" IS NULL`;
}

/** Full-text match, plus trigrams for partial words and typos. */
function keywordSearch(workspace: Workspace, query: string) {
  // Must stay identical to the expression of the "item_search_idx" GIN index.
  const document = Prisma.sql`to_tsvector('simple', "title" || ' ' || coalesce("description", ''))`;
  const pattern = `%${query.replace(/[\\%_]/g, '\\$&')}%`;
  return prisma.$queryRaw<SearchResult[]>`
    SELECT "id", "title", "description", "status"::text AS "status"
    FROM "item", websearch_to_tsquery('simple', ${query}) AS query
    WHERE "deletedAt" IS NULL AND ${workspaceSql(workspace)}
      AND (${document} @@ query OR "title" ILIKE ${pattern} OR ${query} <% "title")
    ORDER BY
      ts_rank(${document}, query) + word_similarity(${query}, "title") DESC,
      "createdAt" DESC
    LIMIT ${LIMIT}`;
}

async function semanticSearch(workspace: Workspace, query: string): Promise<SearchResult[]> {
  if (!isSemanticSearchEnabled()) return [];
  try {
    const embedding = await createEmbedding(query, AbortSignal.timeout(3000));
    return await prisma.$queryRaw<SearchResult[]>`
      SELECT "id", "title", "description", "status"
      FROM (
        SELECT "id", "title", "description", "status"::text AS "status",
          "embedding" <=> ${embedding}::vector AS "distance"
        FROM "item"
        WHERE "deletedAt" IS NULL AND ${workspaceSql(workspace)} AND "embeddingModel" = ${env.EMBEDDINGS_MODEL}
      ) AS candidates
      WHERE "distance" < ${MAX_DISTANCE}
      ORDER BY "distance"
      LIMIT ${LIMIT}`;
  } catch (error) {
    // The embeddings provider being down degrades search, it does not break it.
    logger.warn({ err: error }, 'Semantic search unavailable, using keyword results only');
    return [];
  }
}

/** Reciprocal rank fusion: results found by several searches come first. */
export function mergeRankings<T extends { id: string }>(...rankings: T[][]): T[] {
  const scores = new Map<string, { item: T; score: number }>();
  for (const ranking of rankings) {
    ranking.forEach((item, rank) => {
      const entry = scores.get(item.id) ?? { item, score: 0 };
      entry.score += 1 / (60 + rank);
      scores.set(item.id, entry);
    });
  }
  return [...scores.values()].sort((a, b) => b.score - a.score).map((entry) => entry.item);
}

export async function searchItems(workspace: Workspace, query: string): Promise<SearchResult[]> {
  const [keyword, semantic] = await Promise.all([
    keywordSearch(workspace, query),
    semanticSearch(workspace, query),
  ]);
  return mergeRankings(keyword, semantic).slice(0, LIMIT);
}
