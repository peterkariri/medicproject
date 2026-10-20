import type { Metadata } from 'next';
import { hydrate, SETS } from '@/lib/data/hydrate';
import Image from 'next/image';
import Link from 'next/link';
import { AnimateIn } from '@/components/marketing/AnimateIn';
import { PairingGlobe } from '@/components/marketing/PairingGlobe';
import { KineticText } from '@/components/marketing/KineticText';
import { MatchDemo } from '@/components/marketing/MatchDemo';
import MentorSection from '@/components/marketing/MentorSection';
import { Reveal } from '@/components/marketing/Reveal';
import { ScaleInSection } from '@/components/marketing/ScaleInSection';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { StatsRoad } from '@/components/marketing/StatsRoad';
import { LinkButton } from '@/components/ui/Button';
import { readAuth } from '@/lib/auth/session';
import { cn } from '@/lib/cn';
import { analytics, getInstitutions, programmeSnapshot, ALL_PROGRAMMES } from '@/lib/db';
import { compactNumber } from '@/lib/format';
import { FACES, PHOTOS, type Photo } from '@/lib/photos';
import { ROLE_HOME } from '@/lib/roles';
import { cohortStage } from '@/lib/site';

export const metadata: Metadata = {
  // Absolute: the homepage names the organisation itself, so the
  // "— Global Health Mentorships" template would only repeat it.
  title: { absolute: 'Global Health Mentorships — Mentorship across borders' },
  description:
    'We provide an online mentorship program which facilitates focused engagement between students and young professionals and experienced global health professionals.',
};

const CONSOLES: { photo: Photo; eyebrow: string; title: string; points: string[] }[] = [
  {
    photo: PHOTOS.consoleClinicians,
    eyebrow: 'For the pair',
    title: 'Mentees & mentors',
    points: [
      'A live health score, with the reasons behind it',
      'Goals and milestones that survive a busy rotation',
      'Sessions, notes and messages in one thread',
    ],
  },
  {
    photo: PHOTOS.consoleProgrammes,
    eyebrow: 'For the programme',
    title: 'Programmes & institutions',
    points: [
      'An at-risk queue ordered by who lapses first',
      'One-click intervention with the message pre-written',
      'Cohort outcomes tracked across intakes',
    ],
  },
];

/** Reads cookies and live programme data, so it is always rendered per request. */
export const dynamic = 'force-dynamic';

export default async function LandingPage() {
  try {
    // Only the small set the stat bar actually needs (see SETS.marketing) —
    // and non-fatal: an anonymous visitor's home page should never 500
    // because the database is briefly unreachable. The store already carries
    // sensible seed data underneath, so a failed hydrate just means those
    // numbers instead of live ones, not a broken page.
    await hydrate(SETS.marketing);
  } catch (error) {
    console.warn('[LandingPage] hydrate failed, rendering with seed data:', error);
  }

  const auth = await readAuth();
  const stage = cohortStage();
  const snapshot = programmeSnapshot(ALL_PROGRAMMES);
  const stats = analytics.platformStats;
  const programme = analytics.programmeStats(ALL_PROGRAMMES);
  const institutions = getInstitutions();
  const matchRate = institutions[0]!.metrics.residencyMatchRate;

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader signedIn={Boolean(auth)} home={auth ? ROLE_HOME[auth.role] : '/login'} />

      {/* Hero: the one orchestrated moment on the site. The globe turns to
          each pair of cities as an arc draws a mentor to a mentee across a
          border — the logo's own globe, doing what the programme does. The
          headline is static so it is the largest contentful paint, never
          waiting on the canvas. */}
      <section className="relative isolate overflow-hidden bg-[rgb(var(--brand-night))] text-white">
        <div className="mx-auto grid max-w-content items-center gap-6 px-gutter pb-16 pt-12 md:px-container-margin lg:min-h-[720px] lg:grid-cols-[1fr_1.05fr] lg:gap-0 lg:pb-24 lg:pt-20">
          <div className="relative z-10 max-w-xl">
            <h1 className="font-display text-[44px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[56px] lg:text-[76px]">
              Mentorship across borders
            </h1>
            <p className="mt-6 max-w-[38ch] text-body-lg leading-relaxed text-white/80">
              Since 2015, Global Health Mentorships has paired students and young professionals in
              global health with experienced mentors in other countries — online, through a
              five-month programme run entirely by volunteers.
            </p>

            <div className="mt-9 flex flex-wrap gap-3">
              {auth ? (
                <LinkButton href={ROLE_HOME[auth.role]} variant="accent" size="lg" className="rounded-full px-7">
                  Open your dashboard
                </LinkButton>
              ) : (
                <>
                  <LinkButton href="/contact" variant="accent" size="lg" className="rounded-full px-7">
                    How to apply
                  </LinkButton>
                  <LinkButton
                    href="/team"
                    size="lg"
                    variant="outline"
                    className="rounded-full border-white/30 px-7 text-white hover:bg-white/10"
                  >
                    Meet the team
                  </LinkButton>
                </>
              )}
            </div>

            {/* Where the cohort year is, read from the committee's calendar —
                the single most useful fact for someone deciding whether to
                apply today. */}
            <div className="mt-12 max-w-md border-l-2 border-[rgb(var(--brand-blue))] pl-5">
              <p className="font-display text-label-lg font-semibold text-[rgb(var(--brand-blue))]">
                {stage.headline}
              </p>
              <p className="mt-1 text-label-md leading-relaxed text-white/70">{stage.detail}</p>
            </div>
          </div>

          {/* Bleeds off the right edge on large screens: the globe is bigger
              than the frame, which is what makes it feel like a camera move
              rather than an illustration in a box. */}
          <div className="relative -mx-gutter aspect-square lg:-mr-[28%] lg:ml-0">
            <PairingGlobe className="h-full w-full" />
          </div>
        </div>
      </section>

      {/* Stats, as waypoints along a road rather than a flat number grid ----- */}
      <div className="relative z-10 -mt-10 md:-mt-14">
        <StatsRoad
          stats={[
            // Durable facts only. This used to publish live operational metrics
            // to every visitor — including "0% active in the last 30 days" read
            // straight from the production database, and members described as
            // "clinicians" when most are students and young professionals.
            // Engagement and risk figures belong on the coordinator console.
            { value: '2015', label: 'Pairing mentors and SYPs since' },
            { value: `${compactNumber(stats.totalUsers)}+`, label: 'Mentors and SYPs in the community' },
            { value: '5 months', label: 'Of structured mentorship each cohort' },
            { value: '6', label: 'Cohorts graduated before 2026–27' },
          ]}
        />
      </div>

      {/* Try the matching engine --------------------------------------------- */}
      <section id="platform" className="mx-auto w-[99%] max-w-none px-gutter py-16 md:px-container-margin">
        <ScaleInSection>
          <KineticText
            text="No black-box score"
            className="text-center text-label-sm text-secondary"
          />
          <h2 className="mx-auto mt-4 max-w-xl text-center font-display text-[32px] font-bold leading-tight text-primary md:text-[42px]">
            Every match shows its reasoning
          </h2>
        </ScaleInSection>
        <ScaleInSection className="mt-10">
          <MatchDemo />
        </ScaleInSection>
      </section>

      {/* Trust strip ------------------------------------------------------ */}
      <section className="border-y border-outline-variant/30 bg-surface-container-low">
        <div className="mx-auto flex w-[99%] max-w-none flex-wrap items-center justify-center gap-x-10 gap-y-4 px-gutter py-6 md:justify-between md:px-container-margin">
          <p className="text-label-sm text-on-surface-variant">
            Trusted by teaching institutions
          </p>
          {institutions.slice(0, 5).map((institution) => (
            <p
              key={institution.id}
              className="font-display text-label-md font-bold text-on-surface-variant/80"
              title={institution.name}
            >
              {institution.shortName}
              <span className="ml-2 font-sans text-label-sm font-normal normal-case tracking-normal text-outline">
                {institution.country}
              </span>
            </p>
          ))}
        </div>
      </section>

      <MentorSection />

      {/* Consoles ---------------------------------------------------------- */}
      <section
        id="consoles"
        className="mx-auto w-[99%] max-w-none px-gutter py-16 md:px-container-margin"
      >
        <Reveal>
          <KineticText text="The consoles" className="text-label-sm text-secondary" />
          <h2 className="mt-4 max-w-xl font-display text-[32px] font-bold leading-tight text-primary md:text-[42px]">
            Built for both sides of the pairing
          </h2>
        </Reveal>

        <ul className="mt-12 grid gap-6 [perspective:1200px] md:grid-cols-2">
          {CONSOLES.map((console, index) => (
            <li key={console.title}>
              <AnimateIn variant="tilt-in-fwd-bl" delay={index * 120} className="h-full">
                <article className="lift group flex h-full flex-col overflow-hidden rounded-3xl border border-outline-variant/40 bg-surface-container-lowest shadow-sm hover:shadow-ambient">
                  <div className="overflow-hidden">
                    <Image
                      src={console.photo.src}
                      alt={console.photo.alt}
                      width={console.photo.width}
                      height={console.photo.height}
                      sizes="(max-width: 768px) 100vw, 50vw"
                      /* 4:3 rather than a wider frame: one of these sources is
                         a portrait, and a letterbox crop of it reads as a
                         head-and-shoulders close-up next to the group shot. */
                      className={cn(
                        'aspect-[4/3] w-full object-cover transition-transform duration-700 group-hover:scale-105',
                        console.photo.focal ?? 'object-center',
                      )}
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-7">
                    <p className="text-label-sm text-secondary">
                      {console.eyebrow}
                    </p>
                    <h3 className="mt-2 font-display text-headline-md font-bold text-primary">
                      {console.title}
                    </h3>
                    <ul className="mt-5 flex flex-col gap-3">
                      {console.points.map((point) => (
                        <li key={point} className="flex gap-3 text-label-md text-on-surface">
                          <span
                            aria-hidden
                            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-secondary"
                          />
                          {point}
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              </AnimateIn>
            </li>
          ))}
        </ul>
      </section>

      {/* Voice -------------------------------------------------------------- */}
      <section className="border-y border-outline-variant/30 bg-surface-container-low py-16">
        <div className="mx-auto w-[99%] max-w-none px-gutter md:px-container-margin">
          <Reveal>
            <figure className="mx-auto grid max-w-4xl items-center gap-8 sm:grid-cols-[auto_1fr]">
              <Image
                src={PHOTOS.voiceCoordinator.src}
                alt={PHOTOS.voiceCoordinator.alt}
                width={PHOTOS.voiceCoordinator.width}
                height={PHOTOS.voiceCoordinator.height}
                sizes="176px"
                className="mx-auto h-40 w-40 rounded-[1.75rem] object-cover shadow-ambient sm:h-44 sm:w-44"
              />
              <div>
                <blockquote className="font-display text-headline-md font-semibold leading-snug text-primary md:text-[28px]">
                  “The score turned a vague worry into a scheduled conversation the same
                  afternoon.”
                </blockquote>
                <figcaption className="mt-5 text-label-md text-on-surface-variant">
                  Programme coordinator
                  <span aria-hidden className="mx-2 text-outline">
                    ·
                  </span>
                  teaching hospital, Nairobi
                </figcaption>
              </div>
            </figure>
          </Reveal>
        </div>
      </section>

      {/* CTA ---------------------------------------------------------------- */}
      <section id="start" className="mx-auto w-[99%] max-w-none px-gutter py-16 md:px-container-margin">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem]">
            <Image
              src={PHOTOS.ctaTheatre.src}
              alt={PHOTOS.ctaTheatre.alt}
              width={PHOTOS.ctaTheatre.width}
              height={PHOTOS.ctaTheatre.height}
              sizes="(max-width: 1400px) 100vw, 1400px"
              className="absolute inset-0 h-full w-full object-cover"
            />
            {/* A lighter navy wash: the photograph should still read as itself, not just texture. */}
            <div className="absolute inset-0 bg-primary/45" aria-hidden />
            <div className="relative px-8 py-16 text-center text-on-primary [perspective:1200px] md:py-20">
              <AnimateIn variant="slide-in-elliptic-top-fwd">
                <h2 className="mx-auto max-w-2xl font-display text-[32px] font-bold leading-tight md:text-[42px]">
                  Apply in under two minutes
                </h2>
              </AnimateIn>
              <p className="mx-auto mt-4 max-w-md text-body-md opacity-85">
                Tell us about yourself, and we&rsquo;ll set up your console once your
                application is reviewed.
              </p>
              <div className="mt-9 flex flex-wrap justify-center gap-3">
                <LinkButton href="/contact" size="lg" variant="inverse" className="rounded-full px-7">
                  Apply now
                </LinkButton>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-full border border-on-primary/40 px-7 py-3 text-label-md text-on-primary transition-colors hover:bg-on-primary/10"
                >
                  Sign in
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <SiteFooter />
    </div>
  );
}

/**
 * A six-bar sparkline for the hero's match-rate card.
 *
 * Drawn inline rather than pulled from an icon set: it is a shape, not a
 * symbol, and at this size a chart component would be more machinery than the
 * decoration is worth.
 */
function Sparkline({ className }: { className?: string }) {
  const bars = [40, 55, 48, 70, 82, 100];
  return (
    <svg
      viewBox="0 0 72 24"
      width={72}
      height={24}
      aria-hidden
      className={className}
      fill="currentColor"
    >
      {bars.map((height, index) => (
        <rect
          key={index}
          x={index * 13}
          y={24 - (height / 100) * 24}
          width={7}
          height={(height / 100) * 24}
          rx={2}
          opacity={0.35 + (index / (bars.length - 1)) * 0.65}
        />
      ))}
    </svg>
  );
}
