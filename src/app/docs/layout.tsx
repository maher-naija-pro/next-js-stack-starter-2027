import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { RootProvider } from 'fumadocs-ui/provider/next';

import { authEnabled } from '@/config/features';
import { modules } from '@/config/modules';
import { siteConfig } from '@/config/site';
import { getServerMessages } from '@/i18n/server';
import { docsSource } from '@/lib/source';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const { messages } = await getServerMessages();
  return (
    // The theme is already provided by the root layout.
    <RootProvider theme={{ enabled: false }} search={{ options: { api: '/api/docs-search' } }}>
      <DocsLayout
        tree={docsSource.getPageTree()}
        nav={{ title: siteConfig.name }}
        githubUrl={siteConfig.links.github}
        links={[
          ...(modules.blog ? [{ text: messages.nav.blog, url: '/blog' }] : []),
          ...(authEnabled() ? [{ text: messages.common.dashboard, url: '/dashboard' }] : []),
        ]}
      >
        {children}
      </DocsLayout>
    </RootProvider>
  );
}
