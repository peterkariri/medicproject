import type { Metadata, Viewport } from 'next';
import { Montserrat, Open_Sans } from 'next/font/google';
import { ICON_NAMES } from '@/components/ui/Icon';
import { ThemeProvider } from '@/components/layout/ThemeProvider';
import { PageViewBeacon } from '@/components/marketing/PageViewBeacon';
import { SiteAssistant } from '@/components/marketing/SiteAssistant';
import { ToastProvider } from '@/components/ui/Toast';
import { JsonLd } from '@/components/seo/JsonLd';
import { organisationLd } from '@/lib/seo';
import { siteUrl } from '@/lib/site';
import { THEME_STORAGE_KEY } from '@/lib/theme';
import { loadSiteSettings } from '@/lib/site-settings';
import { SiteSettingsProvider } from '@/components/layout/SiteSettingsProvider';
import './globals.css';

/**
 * Global Health Mentorships' own typefaces, taken from ghmentorships.org:
 * Montserrat for headings and calls to action, Open Sans for body and UI.
 *
 * This previously matched globalhealthlearning.org — a different
 * organisation's site — which is why the product never quite looked like the
 * brand on its own logo.
 */
const openSans = Open_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-body',
  display: 'swap',
});

const montserrat = Montserrat({
  subsets: ['latin'],
  // 800 for the display scale: the brand's headings are heavy and tightly set.
  weight: ['500', '600', '700', '800'],
  variable: '--font-montserrat',
  display: 'swap',
});

/**
 * Material Symbols, subset to exactly the glyphs the product renders.
 * Requesting `icon_names` keeps the download to a few kilobytes instead of the
 * full variable font.
 */
const ICON_FONT_HREF =
  'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,0' +
  `&icon_names=${ICON_NAMES.join(',')}&display=block`;

/** Applied before first paint so the correct theme is never repainted. */
const THEME_BOOTSTRAP = `(function(){try{var s=localStorage.getItem('${THEME_STORAGE_KEY}');var d=s==='dark'||(!s&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';}}catch(e){}})();`;

export const metadata: Metadata = {
  // Makes every relative URL in metadata — canonicals, share images —
  // absolute, as search engines and link previews require.
  metadataBase: new URL(siteUrl()),
  title: {
    default: 'Global Health Mentorships',
    template: '%s — Global Health Mentorships',
  },
  description:
    'Global Health Mentorships pairs students and young professionals in global health with experienced mentors in other countries, in a five-month online programme.',
  applicationName: 'Global Health Mentorships',
  openGraph: { type: 'website', siteName: 'Global Health Mentorships', locale: 'en_GB' },
  twitter: { card: 'summary_large_image', site: '@GHMentorships' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#101218' },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The admin's calendar and form links, for this render and for the browser.
  const settings = await loadSiteSettings();
  return (
    <html
      lang="en"
      className={`${openSans.variable} ${montserrat.variable}`}
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={ICON_FONT_HREF} />
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
      </head>
      <body className="font-sans antialiased">
        <JsonLd data={organisationLd()} />
        <ThemeProvider>
          <ToastProvider>
            <SiteSettingsProvider settings={settings}>{children}</SiteSettingsProvider>
            {/* Here rather than in each page's header so the conversation
                survives navigation; it renders only on public pages. */}
            <SiteAssistant />
            <PageViewBeacon />
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
