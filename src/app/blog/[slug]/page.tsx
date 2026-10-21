import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Markdown } from '@/components/marketing/Markdown';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { Icon } from '@/components/ui/Icon';
import { getPostBySlug } from '@/lib/posts';
import { JsonLd } from '@/components/seo/JsonLd';
import { siteUrl } from '@/lib/site';

/**
 * CDN-cached. Publishing, editing or deleting a post revalidates the blog at
 * once (app/api/admin/posts); the five minutes is only a backstop.
 */
export const revalidate = 300;

/**
 * None prebuilt: each post renders on its first visit and is cached from
 * then on. Without this, a dynamic route renders on every request; and
 * prebuilding would make the build depend on reaching the database.
 */
export async function generateStaticParams() {
  return [];
}

const formatDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : '';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  // Published only, same as the page body — a draft's title must not leak
  // through the document title of a page that 404s.
  const post = await getPostBySlug(slug);
  if (!post) return { title: 'Post not found' };
  return {
    title: `${post.title}`,
    description: post.excerpt,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      title: post.title,
      description: post.excerpt,
      type: 'article',
      url: `/blog/${post.slug}`,
      publishedTime: post.publishedAt ?? undefined,
      authors: [post.authorName],
      ...(post.coverImage ? { images: [post.coverImage] } : {}),
    },
    twitter: { card: 'summary_large_image', title: post.title, description: post.excerpt },
  };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) notFound();

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: post.title,
          description: post.excerpt,
          datePublished: post.publishedAt ?? undefined,
          author: { '@type': 'Person', name: post.authorName },
          publisher: { '@id': `${siteUrl()}/#organization` },
          mainEntityOfPage: `${siteUrl()}/blog/${post.slug}`,
          ...(post.coverImage ? { image: post.coverImage } : {}),
        }}
      />

      <article className="mx-auto max-w-3xl px-gutter py-14 md:px-container-margin md:py-20">
        <Reveal>
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 text-label-sm font-semibold text-on-surface-variant transition-colors hover:text-primary"
          >
            <Icon name="arrow_back" size={14} />
            All posts
          </Link>

          <h1 className="mt-6 font-display text-[32px] font-bold leading-tight text-primary md:text-[42px]">
            {post.title}
          </h1>
          <p className="mt-4 text-label-md text-on-surface-variant">
            {post.authorName}
            {post.publishedAt && ` · ${formatDate(post.publishedAt)}`}
          </p>

          {post.tags.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {post.tags.map((tag) => (
                <li
                  key={tag}
                  className="rounded-full border border-outline-variant/40 px-3 py-1 text-label-sm text-on-surface-variant"
                >
                  {tag}
                </li>
              ))}
            </ul>
          )}
        </Reveal>

        {post.coverImage && (
          <div className="relative mt-8 aspect-[16/9] w-full overflow-hidden rounded-[2rem]">
            <Image src={post.coverImage} alt="" fill sizes="100vw" className="object-cover" priority />
          </div>
        )}

        <div className="mt-8">
          <Markdown source={post.body} />
        </div>
      </article>

      <SiteFooter />
    </div>
  );
}
