import { handleApiError } from '@/lib/api-error';
import { requireApiSession } from '@/lib/auth-server';
import { subscribe } from '@/lib/realtime';

export const dynamic = 'force-dynamic';

const HEARTBEAT_MS = 25_000;
/** The browser reconnects by itself, which re-checks the session regularly. */
const MAX_DURATION_MS = 10 * 60 * 1000;

/** Server-Sent Events: tells the open tabs of a user that something changed. */
export async function GET(request: Request) {
  try {
    const session = await requireApiSession();
    const encoder = new TextEncoder();
    let cleanup = () => {};

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const send = (chunk: string) => controller.enqueue(encoder.encode(chunk));
        const unsubscribe = subscribe(session.user.id, (event) => {
          send(`event: ${event.type}\ndata: {}\n\n`);
        });
        const heartbeat = setInterval(() => send(': ping\n\n'), HEARTBEAT_MS);
        const timeout = setTimeout(() => close(), MAX_DURATION_MS);

        cleanup = () => {
          unsubscribe();
          clearInterval(heartbeat);
          clearTimeout(timeout);
          cleanup = () => {};
        };
        const close = () => {
          cleanup();
          controller.close();
        };
        request.signal.addEventListener('abort', () => cleanup(), { once: true });
        send('retry: 3000\n\n');
      },
      cancel() {
        cleanup();
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        // Tells nginx not to buffer the stream.
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (error) {
    return handleApiError(error, { path: '/api/events' });
  }
}
