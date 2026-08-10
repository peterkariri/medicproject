import type { Metadata, Viewport } from 'next';
import { Montserrat, Mulish } from 'next/font/google';
import { ICON_NAMES } from '@/components/ui/Icon';
import { ThemeProvider } from '@/components/layout/ThemeProvider';
import { ToastProvider } from '@/components/ui/Toast';
import { THEME_STORAGE_KEY } from '@/components/layout/ThemeProvider';
import './globals.css';

/**
 * Typography matched to globalhealthlearning.org: Mulish carries body and UI
 * text, Montserrat carries headings and calls to action.
 */
const mulish = Mulish({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mulish',
  display: 'swap',
});

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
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
  title: {
    default: 'GHMP — Global Health Career Intelligence',
    template: '%s · GHMP Career Intelligence',
  },
  description:
    'Mentorship health, AI-assisted matching and career intelligence for clinicians, programmes and institutions.',
  applicationName: 'GHMP Career Intelligence',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#101218' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${mulish.variable} ${montserrat.variable}`}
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
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
