/**
 * Sends a browser error to /admin/errors. Errors with a digest come from the server, which has
 * already recorded them with their real message and stack.
 */
export function reportClientError(error: unknown) {
  console.error(error);
  if (typeof error === 'object' && error !== null && 'digest' in error) return;

  const body = JSON.stringify({
    name: error instanceof Error ? error.name : 'Error',
    message: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
    path: window.location.pathname,
  });
  navigator.sendBeacon?.('/api/errors', new Blob([body], { type: 'application/json' }));
}
