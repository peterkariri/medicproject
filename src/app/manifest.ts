import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

/** Lets the site be added to a phone's home screen with its own name and icon. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE.name,
    short_name: SITE.shortName,
    description:
      'Online global health mentorship: students and young professionals paired with experienced mentors in other countries.',
    start_url: '/',
    display: 'standalone',
    background_color: '#1B1A33',
    theme_color: '#1B1A33',
    icons: [
      { src: '/icon.png', sizes: 'any', type: 'image/png' },
      { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  };
}
