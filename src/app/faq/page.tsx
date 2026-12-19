import type { Metadata } from 'next';
import { loadSiteSettings } from '@/lib/site-settings';
import Link from 'next/link';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { LinkButton } from '@/components/ui/Button';
import { SITE } from '@/lib/site';
import { FAQS } from '@/content/faq';
import { PageHero } from '@/components/marketing/PageHero';
import { AskBox } from '@/components/marketing/AskBox';
import { Arcs } from '@/components/marketing/Arcs';
import { pageMeta } from '@/lib/seo';
import { JsonLd } from '@/components/seo/JsonLd';

export const metadata: Metadata = pageMeta({
  title: 'FAQ',
  description:
    'Answers to common questions about Global Health Mentorships: when to apply, who can be a mentor, the time it takes and how matching works.',
  path: '/faq',
});

/** Static and CDN-cached; hourly so the header's cohort stage can't lag further. */
export const revalidate = 3600;

export default async function FaqPage() {
  await loadSiteSettings();

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      {/* The questions as structured data: eligible for FAQ results in search. */}
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: FAQS.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        }}
      />

      <PageHero
        title="Questions we hear most from SYPs and mentors"
        intro={<>Something not covered here? Reach out and we&rsquo;ll answer directly.</>}
        aside={<AskBox />}
      />

      <section className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <dl className="mx-auto flex max-w-3xl flex-col divide-y divide-outline-variant/25 rounded-3xl border border-outline-variant/30 bg-surface-container-lowest">
          {FAQS.map((item, index) => (
            <Reveal key={item.q} delay={Math.min(index, 6) * 40}>
              <div className="p-7 transition-colors duration-200 hover:bg-surface-container-high/40">
                <dt className="text-body-lg font-bold text-primary">{item.q}</dt>
                <dd className="mt-2 text-body-md leading-relaxed text-on-surface-variant">
                  {item.a}
                </dd>
              </div>
            </Reveal>
          ))}
        </dl>
      </section>

      <section className="relative overflow-hidden bg-primary py-16 text-on-primary md:py-20">
        <Arcs />
        <div className="relative mx-auto max-w-content px-gutter md:px-container-margin">
          <Reveal>
            <h2 className="max-w-lg font-display text-[28px] font-bold leading-tight md:text-[36px]">
              Still have a question?
            </h2>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
              <LinkButton
                href={`mailto:${SITE.contactEmail}`}
                size="md"
                variant="inverse"
                className="w-full whitespace-nowrap rounded-full py-3 sm:w-auto sm:px-7"
              >
                Contact us
              </LinkButton>
              <Link
                href="/programs"
                className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-full border border-on-primary/40 px-4 py-3 text-label-md text-on-primary sm:w-auto sm:px-7 transition-colors hover:bg-on-primary/10"
              >
                See how to get involved
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
