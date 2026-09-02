import type { Metadata } from 'next';
import Image from 'next/image';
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
import { cn } from '@/lib/cn';
import { PHOTOS } from '@/lib/photos';
import { ROLE_HOME } from '@/lib/roles';

export const metadata: Metadata = {
  title: 'About us — Global Health Mentorships',
  description:
    'How Global Health Mentorships started, what it does, and the volunteer-run nonprofit behind the programme.',
};

export const dynamic = 'force-dynamic';

const VALUES = [
  {
    icon: 'visibility' as const,
    title: 'Visibility',
    body: 'Mentoring works best when it is a normal, visible part of a career — not something a lucky few stumble into. We try to make it ordinary at every level, from a single pairing to a national programme.',
  },
  {
    icon: 'public' as const,
    title: 'Equitable access',
    body: 'A mentor should not depend on which conference you happened to attend or who your supervisor happens to know. We built a structured programme precisely so that access does not run through informal networks alone.',
  },
  {
    icon: 'diversity_3' as const,
    title: 'Reciprocity',
    body: "Mentoring here runs in both directions — a mentee's questions and fresh perspective are part of what a mentor gets out of it too, not a one-way transfer of advice.",
  },
];

const TIMELINE = [
  {
    year: '2015',
    title: 'Founded',
    body: 'Started in January 2015 as a joint initiative of the Swedish Network for International Health and the Global Health Next Generation Network, to give early-career global health professionals structured access to experienced mentors.',
  },
  {
    year: '2016 – 2017',
    title: 'First partnerships',
    body: 'Joined the WHO-linked Global Health Workforce Network and became an official member of the UN SDSN Youth network, and began a standing collaboration with the Canadian Society for International Health’s MentorNet.',
  },
  {
    year: '2021',
    title: 'Women Mentoring Women',
    body: 'Launched a dedicated track pairing female students and young professionals with senior women in global health, run alongside the general programme with the same matching approach.',
  },
  {
    year: 'Today',
    title: 'A global volunteer team',
    body: 'Registered as a nonprofit in Copenhagen, Denmark, and run entirely by volunteers spread across the countries the programme itself serves — coordinating a five-month mentoring cycle each year.',
  },
];

export default async function AboutPage() {
  const auth = await readAuth();

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader signedIn={Boolean(auth)} home={auth ? ROLE_HOME[auth.role] : '/login'} />

      <section className="relative overflow-hidden border-b border-outline-variant/30">
        <PhotoBand photo={PHOTOS.authClinic} overlayClassName="bg-gradient-to-r from-surface/90 via-surface/45 to-transparent" priority />
        <div className="relative mx-auto max-w-content px-gutter py-16 md:px-container-margin md:py-20">
          <Reveal>
            <KineticText text="About us" className="text-label-sm uppercase tracking-[0.2em] text-secondary" />
            <h1 className="mt-4 max-w-2xl font-display text-[36px] font-bold leading-tight text-primary md:text-[48px]">
              Mentoring made structured, not left to chance
            </h1>
            <p className="mt-5 max-w-xl text-body-lg text-on-surface-variant">
              Global Health Mentorships pairs students and young professionals with experienced
              global health practitioners for a facilitated, five-month mentoring relationship —
              built so that a good mentor is something you can apply for, not something you have
              to already know the right people to find.
            </p>
          </Reveal>

          <Reveal delay={100} className="mt-10 inline-flex">
            <div className="flex items-center gap-4 rounded-2xl border border-outline-variant/30 bg-surface/90 px-6 py-4 shadow-ambient backdrop-blur">
              <p className="font-display text-[36px] font-bold leading-none text-primary">11</p>
              <p className="max-w-[9rem] text-label-sm text-on-surface-variant">
                years coordinating global health mentorships, since 2015
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <div className="grid items-center gap-10 md:grid-cols-2">
          <Reveal direction="left">
            <KineticText text="What we do" className="text-label-sm uppercase tracking-[0.2em] text-secondary" />
            <h2 className="mt-4 max-w-lg font-display text-[28px] font-bold leading-tight text-primary md:text-[36px]">
              An online mentorship programme, run as a structured five-month cycle
            </h2>
            <p className="mt-4 max-w-lg text-body-md text-on-surface-variant">
              Students and young professionals (SYPs) are matched with mentors who have at least
              five years of global health experience, in small groups of two to four. Each group
              works through a shared set of monthly modules, with the pairing itself run and
              supported by a team of programme facilitators throughout.
            </p>
          </Reveal>
          <Reveal direction="right">
            <div className="relative">
              <div
                aria-hidden
                className="absolute -right-6 -top-8 -z-10 h-40 w-40 rounded-full bg-secondary/20 blur-3xl"
              />
              <Image
                src={PHOTOS.capabilityWorkspace.src}
                alt={PHOTOS.capabilityWorkspace.alt}
                width={PHOTOS.capabilityWorkspace.width}
                height={PHOTOS.capabilityWorkspace.height}
                sizes="(max-width: 768px) 100vw, 45vw"
                className={cn(
                  'aspect-[4/5] w-full object-cover shadow-ambient-lg',
                  'rounded-tl-[4rem] rounded-tr-lg rounded-br-[4rem] rounded-bl-lg',
                  PHOTOS.capabilityWorkspace.focal ?? 'object-center',
                )}
              />
            </div>
          </Reveal>
        </div>

        <div className="mt-14 grid gap-x-8 gap-y-10 sm:grid-cols-3">
          {VALUES.map((value, index) => (
            <AnimateIn key={value.title} variant="roll-in-right" delay={index * 90} className="h-full">
              <div className="group lift flex h-full flex-col border-t-2 border-primary/20 pt-6 transition-colors hover:border-primary/60">
                <span className="font-display text-[40px] font-bold leading-none text-primary/25 transition-colors duration-300 group-hover:text-primary/40">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="mt-3 mb-4 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110">
                  <Icon name={value.icon} size={18} />
                </div>
                <h3 className="font-display text-body-lg font-bold text-primary">{value.title}</h3>
                <p className="mt-2 text-label-md leading-relaxed text-on-surface-variant">
                  {value.body}
                </p>
              </div>
            </AnimateIn>
          ))}
        </div>
      </section>

      <section className="border-y border-outline-variant/30 bg-surface-container-low py-16">
        <div className="mx-auto max-w-content px-gutter md:px-container-margin">
          <div className="grid gap-12 lg:grid-cols-[1fr_22rem]">
            <div>
              <Reveal>
                <KineticText text="Since 2015" className="text-label-sm uppercase tracking-[0.2em] text-secondary" />
                <h2 className="mt-4 max-w-xl font-display text-[28px] font-bold leading-tight text-primary md:text-[36px]">
                  How it grew
                </h2>
              </Reveal>

              <ol className="relative mt-12 flex flex-col gap-10">
                <div
                  aria-hidden
                  className="absolute bottom-2 top-2 w-px bg-primary/20 left-[4.25rem] sm:left-[7rem]"
                />
                {TIMELINE.map((item, index) => (
                  <Reveal key={item.year} delay={index * 80}>
                    <li className="relative grid grid-cols-[4.5rem_1fr] gap-4 sm:grid-cols-[7rem_1fr] sm:gap-8">
                      <p className="font-display text-headline-sm font-bold leading-tight text-primary sm:text-right">
                        {item.year}
                      </p>
                      <span
                        aria-hidden
                        className="absolute top-1.5 h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-primary bg-surface left-[4.25rem] sm:left-[7rem]"
                      />
                      <div>
                        <h3 className="text-body-lg font-bold text-primary">{item.title}</h3>
                        <p className="mt-1 max-w-2xl text-label-md text-on-surface-variant">
                          {item.body}
                        </p>
                      </div>
                    </li>
                  </Reveal>
                ))}
              </ol>
            </div>

            <Reveal direction="right" className="hidden lg:block">
              <Image
                src={PHOTOS.authWard.src}
                alt={PHOTOS.authWard.alt}
                width={PHOTOS.authWard.width}
                height={PHOTOS.authWard.height}
                sizes="22rem"
                className={cn(
                  'sticky top-24 aspect-[3/4] w-full object-cover shadow-ambient-lg',
                  'rounded-tr-[5rem] rounded-bl-[5rem] rounded-tl-lg rounded-br-lg',
                  PHOTOS.authWard.focal ?? 'object-center',
                )}
              />
            </Reveal>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <div className="grid gap-8 md:grid-cols-2">
          <Reveal direction="left" className="h-full">
            <div className="h-full rounded-3xl bg-surface-container-lowest border border-outline-variant/30 p-8">
              <div className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon name="visibility" size={22} />
              </div>
              <h3 className="font-display text-[22px] font-bold text-primary">Our vision</h3>
              <p className="mt-3 text-body-md leading-relaxed text-on-surface-variant">
                To make mentoring more visible at the individual, national and global level, and
                to make access to it equitable rather than incidental.
              </p>
            </div>
          </Reveal>
          <Reveal direction="right" className="h-full">
            <div className="h-full rounded-3xl bg-surface-container-lowest border border-outline-variant/30 p-8">
              <div className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                <Icon name="rocket_launch" size={22} />
              </div>
              <h3 className="font-display text-[22px] font-bold text-primary">Our mission</h3>
              <p className="mt-3 text-body-md leading-relaxed text-on-surface-variant">
                To create and nurture mutually beneficial mentoring relationships through active
                facilitation, knowledge exchange and international networking.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="relative overflow-hidden bg-primary py-16 text-on-primary">
        <PhotoBand photo={PHOTOS.communityCare} overlayClassName="bg-primary/45" />
        <AuroraGlow />
        <div className="relative mx-auto max-w-content px-gutter text-center md:px-container-margin">
          <Reveal>
            <h2 className="mx-auto max-w-xl font-display text-[28px] font-bold leading-tight md:text-[36px]">
              Registered nonprofit, run by volunteers worldwide
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-body-md opacity-85">
              Global Health Mentorships is registered as a nonprofit in Copenhagen, Denmark. The
              programme itself is run entirely online, by a volunteer team based across the
              countries it serves —{' '}
              <Link href="/team" className="underline underline-offset-2 hover:opacity-90">
                meet the team
              </Link>
              .
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <LinkButton href="/programs" size="lg" variant="inverse" className="rounded-full px-7">
                See how to get involved
                <span aria-hidden>→</span>
              </LinkButton>
              <Link
                href="/faq"
                className="inline-flex items-center gap-2 rounded-full border border-on-primary/40 px-7 py-3 text-label-md text-on-primary transition-colors hover:bg-on-primary/10"
              >
                Read the FAQ
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
