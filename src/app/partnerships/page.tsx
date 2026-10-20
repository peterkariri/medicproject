import type { Metadata } from 'next';
import Link from 'next/link';
import { AuroraGlow } from '@/components/marketing/AuroraGlow';
import { PhotoBand } from '@/components/marketing/PhotoBand';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { LinkButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { readAuth } from '@/lib/auth/session';
import { PHOTOS } from '@/lib/photos';
import { ROLE_HOME } from '@/lib/roles';
import { PARTNERS, type Partner } from '@/content/partnerships';

export const metadata: Metadata = {
  title: 'Partnerships',
  description: 'The organisations Global Health Mentorships partners and cooperates with.',
};

export const dynamic = 'force-dynamic';

export default async function PartnershipsPage() {
  const auth = await readAuth();

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader signedIn={Boolean(auth)} home={auth ? ROLE_HOME[auth.role] : '/login'} />

      <section className="relative overflow-hidden border-b border-outline-variant/30">
        <PhotoBand photo={PHOTOS.capabilityMatching} overlayClassName="bg-gradient-to-r from-surface/90 via-surface/45 to-transparent" priority />
        <div className="relative mx-auto max-w-content px-gutter py-16 md:px-container-margin md:py-20">
          <Reveal>
            <h1 className="max-w-2xl font-display text-[36px] font-bold leading-tight text-primary md:text-[48px]">
              Built alongside the global health community, not apart from it
            </h1>
            <p className="mt-5 max-w-xl text-body-lg text-on-surface-variant">
              From the two networks that founded the programme in 2015 to the chapters running
              Women Mentoring Women today, these are the organisations we cooperate with directly.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <ul className="grid gap-6 [perspective:1200px] md:grid-cols-2">
          {PARTNERS.map((partner, index) => (
            <Reveal key={partner.name} delay={index * 60} className="h-full">
              <li className="lift group h-full rounded-3xl border border-outline-variant/30 bg-surface-container-lowest p-7 hover:border-primary/40 hover:shadow-ambient">
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110">
                  <Icon name="handshake" size={22} />
                </div>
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

      <section className="relative overflow-hidden bg-primary py-16 text-on-primary">
        <PhotoBand photo={PHOTOS.consoleClinicians} overlayClassName="bg-primary/45" />
        <AuroraGlow />
        <div className="relative mx-auto max-w-content px-gutter text-center md:px-container-margin">
          <Reveal>
            <h2 className="mx-auto max-w-lg font-display text-[28px] font-bold leading-tight md:text-[36px]">
              Interested in partnering with us?
            </h2>
            <p className="mx-auto mt-4 max-w-md text-body-md opacity-85">
              We&rsquo;re always open to working with organisations sharing this mission — reach
              out and tell us how you&rsquo;d like to work together.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <LinkButton href="/contact" size="lg" variant="inverse" className="rounded-full px-7">
                Get in touch
              </LinkButton>
              <Link
                href="/about"
                className="inline-flex items-center gap-2 rounded-full border border-on-primary/40 px-7 py-3 text-label-md text-on-primary transition-colors hover:bg-on-primary/10"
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
