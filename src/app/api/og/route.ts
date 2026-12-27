import { legalCopy, legalSlugs } from '@/config/legal';
import { modules } from '@/config/modules';
import { siteConfig } from '@/config/site';
import { DEFAULT_LOCALE, isLocale } from '@/i18n/config';
import { formatDate } from '@/i18n/format';
import { getMarketingMessages } from '@/i18n/messages/marketing';
import { blogSource } from '@/lib/source';
import { socialImage } from './social-image';

/** Only render known public content, never arbitrary titles or URLs from the query string. */
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const path = params.get('path') ?? '/';
  const language = params.get('locale');
  const locale = isLocale(language) ? language : DEFAULT_LOCALE;
  const tagline = getMarketingMessages(locale).tagline;
  if (path === '/') return socialImage(siteConfig.fullName, tagline);
  const policy = legalSlugs.find((slug) => path === `/${slug}`);
  if (policy) return socialImage(legalCopy[locale][policy].title, siteConfig.fullName);
  if (modules.blog) {
    if (path === '/blog') return socialImage('Blog', tagline);
    const slug = /^\/blog\/([^/]+)$/.exec(path)?.[1];
    const post = slug && blogSource.getPage([slug]);
    if (post) {
      const { title, author, date } = post.data;
      return socialImage(title, `${author} · ${formatDate(date, locale)}`);
    }
  }
  return new Response(null, { status: 404 });
}
