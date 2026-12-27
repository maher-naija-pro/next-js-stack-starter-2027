import { z } from 'zod';
import { createDocument, type ZodOpenApiResponseObject } from 'zod-openapi';

import { siteConfig } from '@/config/site';
import type { Item } from '@/generated/prisma/client';
import { ITEM_STATUSES } from '@/lib/item-status';
import { ITEM_SORTS, itemInputSchema } from '@/lib/items';

// These schemas validate the requests *and* generate the OpenAPI document: they cannot diverge.

export const itemSchema = z
  .object({
    id: z.uuid(),
    title: z.string().meta({ example: 'Ship first feature' }),
    description: z.string().nullable(),
    status: z.enum(ITEM_STATUSES),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'Item' });

export const itemPathSchema = z.object({ id: z.uuid() });

export const itemQuerySchema = z.object({
  q: z.string().trim().max(100).optional().meta({ description: 'Text to look for' }),
  status: z.enum(ITEM_STATUSES).optional(),
  sort: z.enum(ITEM_SORTS).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(20),
});

export const createItemSchema = itemInputSchema.meta({ id: 'CreateItem' });

export const updateItemSchema = itemInputSchema
  .partial()
  .refine((input) => Object.values(input).some((value) => value !== undefined), {
    message: 'Provide at least one field',
  })
  .meta({ id: 'UpdateItem' });

const itemListSchema = z
  .object({
    data: z.array(itemSchema),
    page: z.number().int(),
    perPage: z.number().int(),
    total: z.number().int(),
  })
  .meta({ id: 'ItemList' });

const errorSchema = z
  .object({ error: z.string(), details: z.record(z.string(), z.unknown()).optional() })
  .meta({ id: 'Error' });

export function serializeItem(item: Item): z.infer<typeof itemSchema> {
  return {
    id: item.id,
    title: item.title,
    description: item.description,
    status: item.status,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}

const json = (description: string, schema: z.ZodType): ZodOpenApiResponseObject => ({
  description,
  content: { 'application/json': { schema } },
});

const errors = {
  '401': json('Missing or invalid API key', errorSchema),
  '403': json('The API key lacks the required permission', errorSchema),
  '429': json('Rate limit exceeded', errorSchema),
};
const invalid = { '400': json('Invalid request', errorSchema) };
const notFound = { '404': json('Item not found', errorSchema) };

export function getOpenApiDocument() {
  return createDocument({
    openapi: '3.1.0',
    info: {
      title: `${siteConfig.name} API`,
      version: '1.0.0',
      description:
        'Manage the items of your personal workspace. Create an API key in **Settings → API keys**.',
    },
    servers: [{ url: siteConfig.url }],
    security: [{ apiKey: [] }],
    components: { securitySchemes: { apiKey: { type: 'http', scheme: 'bearer' } } },
    paths: {
      '/api/v1/items': {
        get: {
          operationId: 'listItems',
          summary: 'List items',
          tags: ['Items'],
          requestParams: { query: itemQuerySchema },
          responses: { '200': json('A page of items', itemListSchema), ...invalid, ...errors },
        },
        post: {
          operationId: 'createItem',
          summary: 'Create an item',
          tags: ['Items'],
          requestBody: { content: { 'application/json': { schema: createItemSchema } } },
          responses: { '201': json('The created item', itemSchema), ...invalid, ...errors },
        },
      },
      '/api/v1/items/{id}': {
        get: {
          operationId: 'getItem',
          summary: 'Get an item',
          tags: ['Items'],
          requestParams: { path: itemPathSchema },
          responses: { '200': json('The item', itemSchema), ...errors, ...notFound },
        },
        patch: {
          operationId: 'updateItem',
          summary: 'Update an item',
          tags: ['Items'],
          requestParams: { path: itemPathSchema },
          requestBody: { content: { 'application/json': { schema: updateItemSchema } } },
          responses: {
            '200': json('The updated item', itemSchema),
            ...invalid,
            ...errors,
            ...notFound,
          },
        },
        delete: {
          operationId: 'deleteItem',
          summary: 'Delete an item',
          tags: ['Items'],
          requestParams: { path: itemPathSchema },
          responses: { '204': { description: 'Deleted' }, ...errors, ...notFound },
        },
      },
    },
  });
}
