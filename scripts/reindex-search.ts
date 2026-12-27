/** Computes the embeddings of the items that have none for the configured model. */
import 'dotenv/config';

import { embedItem, isSemanticSearchEnabled } from '../src/lib/embeddings';
import { env } from '../src/lib/env';
import { prisma } from '../src/lib/prisma';

async function main() {
  if (!isSemanticSearchEnabled()) {
    throw new Error('Set EMBEDDINGS_API_KEY first.');
  }
  const items = await prisma.item.findMany({
    where: {
      OR: [{ embeddingModel: null }, { embeddingModel: { not: env.EMBEDDINGS_MODEL } }],
    },
    select: { id: true },
  });
  for (const [index, { id }] of items.entries()) {
    await embedItem(id);
    if ((index + 1) % 50 === 0) console.log(`${index + 1}/${items.length}`);
  }
  console.log(`${items.length} items indexed`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
