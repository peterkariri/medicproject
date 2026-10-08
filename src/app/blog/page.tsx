import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { AnimateIn } from '@/components/marketing/AnimateIn';
import { KineticText } from '@/components/marketing/KineticText';
import { PhotoBand } from '@/components/marketing/PhotoBand';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { Icon } from '@/components/ui/Icon';
import { readAuth } from '@/lib/auth/session';
import { PHOTOS } from '@/lib/photos';
import { listPosts } from '@/lib/posts';
import { ROLE_HOME } from '@/lib/roles';

export const metadata: Metadata = {
  title: 'Blog — Global Health Mentorships',
  description: 'Writing from the Global Health Mentorships team on mentorship, equity and global health careers.',
};

export const dynamic = 'force-dynamic';

const formatDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : '';

export default async function BlogIndexPage() {
  const auth = await readAuth();
  // Never includes drafts: `listPosts` filters on status rather than on a
  // date, so a post scheduled by hand does not leak before it is published.
  const posts = await listPosts({ status: 'published' });

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader signedIn={Boolean(auth)} home={auth ? ROLE_HOME[auth.role] : '/login'} />

      <section className="relative overflow-hidden border-b border-outline-variant/30">
        <PhotoBand
          photo={PHOTOS.communityCare}
          overlayClassName="bg-gradient-to-r from-surface/90 via-surface/45 to-transparent"
          priority
        />
        <div className="relative mx-auto max-w-content px-gutter py-16 md:px-container-margin md:py-20">
          <Reveal>
            <KineticText text="Blog" className="text-label-sm uppercase tracking-[0.2em] text-secondary" />
            <h1 className="mt-4 max-w-2xl font-display text-[36px] font-bold leading-tight text-primary md:text-[48px]">
              Notes from the programme
            </h1>
            <p className="mt-5 max-w-xl text-body-lg text-on-surface-variant">
              Writing from mentors, mentees and the team running Global Health Mentorships.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        {posts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-outline-variant/50 px-7 py-16 text-center">
            <Icon name="inventory_2" size={28} className="text-outline" />
            <p className="mt-3 font-display text-[20px] font-bold text-on-surface">
              Nothing published yet
            </p>
            <p className="mx-auto mt-2 max-w-sm text-body-md text-on-surface-variant">
              The first post is on its way. In the meantime, the programme pages explain how
              mentorship here works.
            </p>
            <Link
              href="/programs"
              className="mt-5 inline-flex items-center gap-1.5 text-label-lg font-semibold text-primary hover:underline"
            >
              Read about the programme
              <Icon name="arrow_forward" size={16} />
            </Link>
          </div>
        ) : (
          <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((post, index) => (
              <AnimateIn key={post.id} variant="swing-in-top-fwd" delay={index * 60} className="h-full">
                <li className="lift group flex h-full flex-col overflow-hidden rounded-3xl border border-outline-variant/30 bg-surface-container-lowest hover:border-primary/40 hover:shadow-ambient">
                  <Link href={`/blog/${post.slug}`} className="flex h-full flex-col">
                    {post.coverImage && (
                      <div className="relative aspect-[16/9] w-full overflow-hidden">
                        <Image
                          src={post.coverImage}
                          alt=""
                          fill
                          sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                    )}
                    <div className="flex flex-1 flex-col p-6">
                      <p className="text-label-sm text-outline">
                        {formatDate(post.publishedAt)} · {post.authorName}
                      </p>
                      <h2 className="mt-2 font-display text-[20px] font-bold leading-tight text-primary">
                        {post.title}
                      </h2>
                      <p className="mt-3 flex-1 text-body-sm leading-relaxed text-on-surface-variant">
                        {post.excerpt}
                      </p>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-label-sm font-semibold text-primary">
                        Read more
                        <Icon name="arrow_forward" size={14} />
                      </span>
                    </div>
                  </Link>
                </li>
              </AnimateIn>
            ))}
          </ul>
        )}
      </section>

      <SiteFooter />
    </div>
  );
}
