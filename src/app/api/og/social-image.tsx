import { ImageResponse } from 'next/og';

import { siteConfig } from '@/config/site';
import { imageSize } from '@/lib/social-metadata';

export function socialImage(title: string, subtitle: string) {
  const heading = title.length > 108 ? `${title.slice(0, 107)}…` : title;
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '60px 76px',
        width: '100%',
        height: '100%',
        color: '#f8fafc',
        backgroundImage: 'linear-gradient(120deg, #09090b, #172554)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', fontSize: 36 }}>
        <svg
          aria-hidden="true"
          width="54"
          height="54"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#93c5fd"
          strokeWidth="1.8"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <path d="m2 7 10-5 10 5-10 5Z M2 12l10 5 10-5 M2 17l10 5 10-5" />
        </svg>
        <span style={{ marginLeft: 18 }}>{siteConfig.name}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div
          style={{
            fontSize: heading.length > 55 ? 58 : 78,
            lineHeight: 1.1,
            fontWeight: 700,
            letterSpacing: -2,
            wordBreak: 'break-word',
          }}
        >
          {heading}
        </div>
        <div style={{ marginTop: 24, fontSize: 30, color: '#bfdbfe' }}>{subtitle}</div>
      </div>
      <div
        style={{ borderTop: '2px solid #334155', paddingTop: 20, fontSize: 24, color: '#cbd5e1' }}
      >
        {new URL(siteConfig.url).host}
      </div>
    </div>,
    { ...imageSize, headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' } },
  );
}
