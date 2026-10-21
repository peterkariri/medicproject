import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { SITE, siteUrl } from './site';

export const OG_SIZE = { width: 1200, height: 630 };

/**
 * The card a shared link previews with: the brand's night, its globe, and
 * the page's line in white. One design for every page, so a link to any of
 * them is recognisably the organisation's.
 */
export async function ogCard({ kicker, title }: { kicker: string; title: string }) {
  const globe = await readFile(join(process.cwd(), 'public/brand/globe-mark.svg'));
  const globeSrc = `data:image/svg+xml;base64,${globe.toString('base64')}`;
  const host = siteUrl().replace(/^https?:\/\//, '');

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          position: 'relative',
          background: '#1B1A33',
          color: '#F3F7F7',
          fontFamily: 'sans-serif',
          overflow: 'hidden',
        }}
      >
        {/* The globe, bleeding off the right edge as it does in the hero. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={globeSrc} width={560} height={560} alt="" style={{ position: 'absolute', right: -120, top: 35 }} />
        <div
          style={{
            position: 'absolute',
            right: -140,
            top: 15,
            width: 600,
            height: 600,
            borderRadius: 9999,
            border: '2px solid rgba(78, 173, 183, 0.45)',
            display: 'flex',
          }}
        />
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '72px 80px', width: 760 }}>
          <div style={{ display: 'flex', fontSize: 30, fontWeight: 700, color: '#4EADB7' }}>{kicker}</div>
          <div style={{ display: 'flex', fontSize: title.length > 48 ? 56 : 68, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1.5 }}>
            {title}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', fontSize: 26, color: 'rgba(243, 247, 247, 0.7)' }}>
            <div style={{ width: 14, height: 14, borderRadius: 9999, background: '#E84A43', marginRight: 16, display: 'flex' }} />
            {host}
          </div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}

export const OG_ALT = `${SITE.name} — Mentorship across borders`;
