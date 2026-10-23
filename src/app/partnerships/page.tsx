import type { Metadata } from 'next';
import Link from 'next/link';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { LinkButton } from '@/components/ui/Button';
import { PHOTOS } from '@/lib/photos';
import { PARTNERS, type Partner } from '@/content/partnerships';
import { PageHero } from '@/components/marketing/PageHero';
import { Arcs } from '@/components/marketing/Arcs';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'Partnerships',
  description:
    'The networks and organisations Global Health Mentorships works with, from its two 2015 co-founders to UN SDSN Youth and Women in Global Health.',
  path: '/partnerships',
});

/** Static and CDN-cached; hourly so the header's cohort stage can't lag further. */
export const revalidate = 3600;

export default async function PartnershipsPage() {

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />

      <PageHero
        title="Built alongside the global health community, not apart from it"
        intro={<>From the two networks that founded the programme in 2015 to the chapters running Women Mentoring Women today, these are the organisations we cooperate with directly.</>}
        photo={PHOTOS.worldOutreachKaduna}
      />

      <section className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <ul className="grid gap-6 [perspective:1200px] md:grid-cols-2">
          {PARTNERS.map((partner, index) => (
            <Reveal key={partner.name} delay={index * 60} className="h-full">
              <li className="h-full border-t-2 border-primary/25 pt-6">
                <h2 className="font-display text-body-lg font-bold text-primary">
                  {partner.name}
                </h2>
                {partner.since && (
                  <p className="mt-1 text-label-sm text-secondary">
                    {partner.since}
                  </p>
                )}
                <p className="mt-3 text-label-md leading-relaxed text-on-surface-variant">
                  {partner.body}
                </p>
              </li>
            </Reveal>
          ))}
        </ul>
      </section>

      <section className="relative overflow-hidden bg-primary py-16 text-on-primary md:py-20">
        <Arcs />
        <div className="relative mx-auto max-w-content px-gutter md:px-container-margin">
          <Reveal>
            <h2 className="max-w-lg font-display text-[28px] font-bold leading-tight md:text-[36px]">
              Interested in partnering with us?
            </h2>
            <p className="mt-4 max-w-md text-body-md opacity-85">
              We&rsquo;re always open to working with organisations sharing this mission — reach
              out and tell us how you&rsquo;d like to work together.
            </p>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
              <LinkButton href="/contact" size="md" variant="inverse" className="w-full whitespace-nowrap rounded-full py-3 sm:w-auto sm:px-7">
                Get in touch
              </LinkButton>
              <Link
                href="/about"
                className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-full border border-on-primary/40 px-4 py-3 text-label-md text-on-primary sm:w-auto sm:px-7 transition-colors hover:bg-on-primary/10"
              >
                About the programme
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
