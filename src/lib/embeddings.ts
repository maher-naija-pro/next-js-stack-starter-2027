import { env } from '@/lib/env';
import { prisma } from '@/lib/prisma';
import { requestId } from '@/lib/request-id';

export function isSemanticSearchEnabled(): boolean {
  return Boolean(env.EMBEDDINGS_API_KEY);
}

/** Calls an OpenAI-compatible `/embeddings` endpoint and returns a pgvector literal. */
export async function createEmbedding(input: string, signal?: AbortSignal): Promise<string> {
  const response = await fetch(`${env.EMBEDDINGS_API_URL}/embeddings`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.EMBEDDINGS_API_KEY}`,
      'Content-Type': 'application/json',
      'X-Request-Id': await requestId(),
    },
    body: JSON.stringify({ model: env.EMBEDDINGS_MODEL, input }),
    signal: signal ?? AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new Error(`Embeddings request failed (${response.status})`);
  }
  const body = (await response.json()) as { data: Array<{ embedding: number[] }> };
  const embedding = body.data[0]?.embedding;
  if (!embedding?.length) throw new Error('Embeddings response is empty');
  return JSON.stringify(embedding);
}

export async function embedItem(itemId: string): Promise<void> {
  if (!isSemanticSearchEnabled()) return;
  const item = await prisma.item.findUnique({ where: { id: itemId, deletedAt: null } });
  if (!item) return;

  const embedding = await createEmbedding(
    [item.title, item.description].filter(Boolean).join('\n'),
  );
  await prisma.$executeRaw`
    UPDATE "item"
    SET "embedding" = ${embedding}::vector, "embeddingModel" = ${env.EMBEDDINGS_MODEL}
    WHERE "id" = ${itemId}::uuid AND "deletedAt" IS NULL AND "updatedAt" = ${item.updatedAt}`;
}
