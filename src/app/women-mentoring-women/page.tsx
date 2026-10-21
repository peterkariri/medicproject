import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { PhotoReveal } from '@/components/marketing/PhotoReveal';
import { KineticText } from '@/components/marketing/KineticText';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { LinkButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';
import { PHOTOS } from '@/lib/photos';
import { PageHero } from '@/components/marketing/PageHero';
import { Arcs } from '@/components/marketing/Arcs';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'Women Mentoring Women',
  description:
    'Women Mentoring Women: a dedicated track pairing female students and young professionals with senior women in global health, run with Women in Global Health.',
  path: '/women-mentoring-women',
});

/** Static and CDN-cached; hourly so the header's cohort stage can't lag further. */
export const revalidate = 3600;

export default async function WomenMentoringWomenPage() {

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />

      <PageHero
        title="Women supporting women, on purpose"
        intro={<>A dedicated track, run alongside the general programme, that matches female students and young professionals with senior women leading in global health — building a pipeline where today&rsquo;s mentee becomes tomorrow&rsquo;s mentor.</>}
        photo={PHOTOS.wmwSolidarity}
      />

      <section className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <div className="grid items-center gap-10 md:grid-cols-2">
          <PhotoReveal className="rounded-[3rem_1rem_3rem_1rem] shadow-ambient-lg">
            <Image
              src={PHOTOS.capabilityHealth.src}
              alt={PHOTOS.capabilityHealth.alt}
              width={PHOTOS.capabilityHealth.width}
              height={PHOTOS.capabilityHealth.height}
              sizes="(max-width: 768px) 100vw, 45vw"
              className="aspect-[4/5] w-full object-cover object-[50%_25%]"
            />
          </PhotoReveal>
          <Reveal>
            <h2 className="font-display text-[24px] font-bold text-primary">Why a separate track</h2>
            <p className="mt-3 text-body-md leading-relaxed text-on-surface-variant">
              Women in global health careers consistently report a harder time finding mentors,
              sponsors and the informal networks that tend to open senior roles — not for lack of
              ambition, but because those networks have historically run through channels more
              available to their male peers. A general mentoring pool doesn&rsquo;t fix that on
              its own; a track built specifically to counter it can.
            </p>
          </Reveal>
        </div>

        <div className="mt-16 grid items-center gap-10 md:grid-cols-2">
          <Reveal className="md:order-2">
            <Image
              src={PHOTOS.capabilityMatching.src}
              alt={PHOTOS.capabilityMatching.alt}
              width={PHOTOS.capabilityMatching.width}
              height={PHOTOS.capabilityMatching.height}
              sizes="(max-width: 768px) 100vw, 45vw"
              className={cn(
                'aspect-[4/3] w-full object-cover shadow-ambient-lg',
                'rounded-[1rem_3rem_1rem_3rem]',
                PHOTOS.capabilityMatching.focal ?? 'object-center',
              )}
            />
          </Reveal>
          <Reveal className="md:order-1">
            <h2 className="font-display text-[24px] font-bold text-primary">How the campaign works</h2>
            <p className="mt-3 text-body-md leading-relaxed text-on-surface-variant">
              Female SYPs are matched with senior women in global health using the same matching
              approach as the general programme, over the same five-month cycle. The shared
              monthly modules are adapted to focus on the specific obstacles women more often
              face when building a career in the field.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="border-y border-outline-variant/30 bg-surface-container-low py-16">
        <div className="mx-auto max-w-content px-gutter md:px-container-margin">
          <Reveal>
            <KineticText
              text="Campaign partners"
              className="text-label-sm text-secondary"
            />
            <h2 className="mt-3 font-display text-[24px] font-bold text-primary">
              Run with Women in Global Health
            </h2>
          </Reveal>
          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            {['Women in Global Health — Finland Chapter', 'Women in Global Health — India Chapter'].map(
              (partner, index) => (
                <Reveal key={partner} delay={index * 80}>
                  <div className="flex items-center gap-4 border-l-2 border-[rgb(var(--brand-blue))] py-1 pl-5">
                    <div>
                      <p className="text-label-lg font-bold text-primary">{partner}</p>
                      <p className="text-label-sm text-on-surface-variant">
                        Technical and advising partner since 2021
                      </p>
                    </div>
                  </div>
                </Reveal>
              ),
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <Reveal>
          <figure className="mx-auto max-w-3xl rounded-3xl border border-outline-variant/30 bg-surface-container-lowest p-8 md:p-10">
            <Icon name="diversity_3" size={28} className="text-primary/40" />
            <blockquote className="mt-4 font-display text-[20px] font-medium leading-relaxed text-primary md:text-[24px]">
              &ldquo;Experienced mentors are essential in empowering young female professionals by
              offering guidance and support, providing emerging leaders with valuable role models,
              and granting access to professional growth networks. The WMW program&rsquo;s support
              of female future leaders in Global Health aligns with WGH&rsquo;s aim for
              gender-transformative leadership to achieve equal representation of women in
              leadership and decision-making roles.&rdquo;
            </blockquote>
            <figcaption className="mt-5 text-label-md text-on-surface-variant">
              Ann Bacon
              <span aria-hidden className="mx-2 text-outline">·</span>
              Women in Global Health, Finland
            </figcaption>
          </figure>
        </Reveal>
      </section>

      <section className="relative overflow-hidden bg-primary py-16 text-on-primary md:py-20">
        <Arcs />
        <div className="relative mx-auto max-w-content px-gutter md:px-container-margin">
          <Reveal>
            <h2 className="max-w-lg font-display text-[28px] font-bold leading-tight md:text-[36px]">
              Apply to the next Women Mentoring Women cohort
            </h2>
            <p className="mt-4 max-w-md text-body-md opacity-85">
              Get in touch and note your interest in the Women Mentoring Women track when the
              next application window opens.
            </p>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
              <LinkButton href="/contact" size="md" variant="inverse" className="w-full whitespace-nowrap rounded-full py-3 sm:w-auto sm:px-7">
                Apply now
              </LinkButton>
              <Link
                href="/programs"
                className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-full border border-on-primary/40 px-4 py-3 text-label-md text-on-primary sm:w-auto sm:px-7 transition-colors hover:bg-on-primary/10"
              >
                See all programmes
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
