import { getOpenApiDocument } from '@/lib/api-v1-schemas';

export function GET() {
  return Response.json(getOpenApiDocument());
}
