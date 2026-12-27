import { hasStarted } from '@/lib/startup';
import { GET as ready } from '../route';

export async function GET(_request: Request, { params }: { params: Promise<{ probe: string }> }) {
  const { probe } = await params;
  if (probe === 'ready') return ready();
  if (probe === 'live') return Response.json({ status: 'ok' });
  if (probe !== 'startup') return new Response(null, { status: 404 });
  const started = hasStarted();
  return Response.json({ status: started ? 'ok' : 'starting' }, { status: started ? 200 : 503 });
}
