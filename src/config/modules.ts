// Public, build-time switches. Keep this file dependency-free for the CLI and proxy.
export const modules = {
  files: true,
  billing: true,
  blog: true,
  docs: true,
  support: true,
  analytics: true,
  organization: true,
  apiDocs: true,
  examples: true,
};

export const moduleRoutes: Record<keyof typeof modules, string[]> = {
  files: ['/files', '/api/files'],
  billing: ['/billing', '/api/webhooks/stripe'],
  blog: ['/blog'],
  docs: ['/docs', '/api/docs-search'],
  support: ['/support', '/admin/support', '/api/support'],
  analytics: ['/admin/analytics', '/api/track'],
  organization: ['/organization', '/accept-invitation', '/api/auth/organization'],
  apiDocs: ['/api-docs', '/api/openapi.json'],
  examples: ['/api/example'],
};

export function isRouteEnabled(pathname: string): boolean {
  return (Object.keys(moduleRoutes) as (keyof typeof modules)[]).every(
    (key) =>
      modules[key] ||
      !moduleRoutes[key].some((base) => pathname === base || pathname.startsWith(`${base}/`)),
  );
}
