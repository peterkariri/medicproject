import { OG_SIZE, ogCard } from '@/lib/og';
import { getPostBySlug } from '@/lib/posts';

/** A post's share card carries its own title. */
export const alt = 'A post from the Global Health Mentorships blog';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPostBySlug(slug).catch(() => null);
  return ogCard({ kicker: 'From the blog', title: post?.title ?? 'Notes from the programme' });
}
