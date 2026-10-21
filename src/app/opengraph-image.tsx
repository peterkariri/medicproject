import { OG_ALT, OG_SIZE, ogCard } from '@/lib/og';

/** The share card for every page that has no card of its own. */
export const alt = OG_ALT;
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  return ogCard({ kicker: 'Global Health Mentorships', title: 'Mentorship across borders' });
}
