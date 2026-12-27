// Instrumentation and route handlers may be compiled into different server chunks.
const runtime = globalThis as typeof globalThis & { starterReady?: boolean };
export function markStarted() {
  runtime.starterReady = true;
}
export function hasStarted() {
  return runtime.starterReady === true;
}
