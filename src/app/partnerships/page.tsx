import type { Metadata } from 'next';
import Link from 'next/link';
import { AnimateIn } from '@/components/marketing/AnimateIn';
import { AuroraGlow } from '@/components/marketing/AuroraGlow';
import { KineticText } from '@/components/marketing/KineticText';
import { PhotoBand } from '@/components/marketing/PhotoBand';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { LinkButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { readAuth } from '@/lib/auth/session';
import { PHOTOS } from '@/lib/photos';
import { ROLE_HOME } from '@/lib/roles';

export const metadata: Metadata = {
  title: 'Partnerships — Global Health Mentorships',
  description: 'The organisations Global Health Mentorships partners and cooperates with.',
};

export const dynamic = 'force-dynamic';

interface Partner {
  name: string;
  since?: string;
  body: string;
}

const PARTNERS: Partner[] = [
  {
    name: 'Women in Global Health — Finland Chapter',
    since: 'Since 2021',
    body: 'Technical and advising partner for the Women Mentoring Women campaign, supporting the matching and facilitation of female-only mentoring groups.',
  },
  {
    name: 'Women in Global Health — India Chapter',
    since: 'Since 2021',
    body: 'Technical and advising partner for the Women Mentoring Women campaign alongside the Finland chapter.',
  },
  {
    name: 'Irish Global Health Network (IGHN)',
    body: 'Its Student Outreach Team, based at the Royal College of Surgeons in Dublin, works to widen global health awareness and opportunity for students across Ireland — open to any third-level student or young professional there.',
  },
  {
    name: 'UN SDSN Youth',
    since: 'Member since August 2017',
    body: 'The youth arm of the UN Sustainable Development Solutions Network, connecting young people to the Sustainable Development Goals and giving them a platform to shape how those goals get implemented regionally.',
  },
  {
    name: 'Global Health Workforce Network',
    body: 'A World Health Organization mechanism for stakeholder dialogue on health workforce policy. Global Health Mentorships is part of its Youth Hub.',
  },
  {
    name: 'Swedish Network for International Health (SNIH)',
    since: 'Co-founder, January 2015',
    body: 'Co-founded Global Health Mentorships together with the Global Health Next Generation Network, and regularly hosts the programme at its conferences.',
  },
  {
    name: 'Global Health Next Generation Network (GHNGN)',
    since: 'Co-founder, January 2015',
    body: 'Co-founded Global Health Mentorships together with the Swedish Network for International Health.',
  },
  {
    name: 'Canadian Society for International Health — MentorNet',
    since: 'Since June 2016',
    body: 'A standing collaboration that has included co-authoring a book chapter on graduate global health practicums, published in a 2017 global health education text.',
  },
  {
    name: 'Rotary Club of Ryde, Australia',
    since: 'Funding partner, 2016',
    body: 'Funded our first online learning platform and programme domain in 2016 — the infrastructure the very first cohorts ran on — and later supported the mentor–mentee networking platform used today.',
  },
];

export default async function PartnershipsPage() {
  const auth = await readAuth();

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader signedIn={Boolean(auth)} home={auth ? ROLE_HOME[auth.role] : '/login'} />

      <section className="relative overflow-hidden border-b border-outline-variant/30">
        <PhotoBand photo={PHOTOS.capabilityMatching} overlayClassName="bg-gradient-to-r from-surface/90 via-surface/45 to-transparent" priority />
        <div className="relative mx-auto max-w-content px-gutter py-16 md:px-container-margin md:py-20">
          <Reveal>
            <KineticText text="Partnerships" className="text-label-sm uppercase tracking-[0.2em] text-secondary" />
            <h1 className="mt-4 max-w-2xl font-display text-[36px] font-bold leading-tight text-primary md:text-[48px]">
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
            <AnimateIn key={partner.name} variant="swing-in-top-fwd" delay={index * 60} className="h-full">
              <li className="lift group h-full rounded-3xl border border-outline-variant/30 bg-surface-container-lowest p-7 hover:border-primary/40 hover:shadow-ambient">
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110">
                  <Icon name="handshake" size={22} />
                </div>
                <h2 className="font-display text-body-lg font-bold text-primary">
                  {partner.name}
                </h2>
                {partner.since && (
                  <p className="mt-1 text-label-sm uppercase tracking-wider text-secondary">
                    {partner.since}
                  </p>
                )}
                <p className="mt-3 text-label-md leading-relaxed text-on-surface-variant">
                  {partner.body}
                </p>
              </li>
            </AnimateIn>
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
                <span aria-hidden>→</span>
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
