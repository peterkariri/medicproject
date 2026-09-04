import type { Metadata } from 'next';
import { hydrate, SETS } from '@/lib/data/hydrate';
import Image from 'next/image';
import Link from 'next/link';
import { AnimateIn } from '@/components/marketing/AnimateIn';
import { HeroCarousel } from '@/components/marketing/HeroCarousel';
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

export const metadata: Metadata = {
  title: 'Global Health Mentorships — Mentoring for students & young professionals',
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
  const snapshot = programmeSnapshot(ALL_PROGRAMMES);
  const stats = analytics.platformStats;
  const programme = analytics.programmeStats(ALL_PROGRAMMES);
  const institutions = getInstitutions();
  const matchRate = institutions[0]!.metrics.residencyMatchRate;

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader signedIn={Boolean(auth)} home={auth ? ROLE_HOME[auth.role] : '/login'} />

      {/* Hero ------------------------------------------------------------- */}
      {/* A single gentle wave along the bottom edge rather than a hard line —
          defined once as a reusable clipPath in fractional (objectBoundingBox)
          units, so it holds its shape at any width instead of needing a fixed
          pixel path. */}
      <svg width="0" height="0" aria-hidden className="absolute">
        <defs>
          <clipPath id="hero-wave-clip" clipPathUnits="objectBoundingBox">
            <path d="M0,0 H1 V0.9 C0.85,0.9 0.85,1 0.65,1 L0.35,1 C0.15,1 0.15,0.88 0,0.88 Z" />
          </clipPath>
        </defs>
      </svg>
      <section
        className="relative flex min-h-[600px] items-center overflow-hidden lg:min-h-[750px]"
        style={{ clipPath: 'url(#hero-wave-clip)' }}
      >
        <HeroCarousel
          photos={[
            PHOTOS.heroCollaboration,
            PHOTOS.consoleProgrammes,
            PHOTOS.communityCare,
            PHOTOS.ctaTheatre,
          ]}
        />
        <div className="absolute inset-0 bg-surface/50 lg:bg-transparent lg:bg-gradient-to-r lg:from-surface/90 lg:via-surface/35 lg:to-transparent" />

        <div className="relative mx-auto flex w-[99%] max-w-none justify-start px-gutter py-14 md:px-container-margin lg:py-20">
          <Reveal direction="left" className="w-full lg:w-[55%] lg:pr-12">
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-outline-variant/50 bg-surface-container-low px-4 py-1.5 text-label-sm uppercase tracking-wider text-on-surface-variant">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-secondary" />
              Built with teaching hospitals and their trainees
            </p>

            <h1 className="font-display text-[40px] font-bold leading-[1.06] tracking-tight text-primary md:text-[60px]">
              Global Health Mentorships
            </h1>

            <p className="mt-6 max-w-md text-body-lg text-on-surface-variant">
              An online mentorship programme pairing students and young professionals with
              experienced global health practitioners — matched by an engine that shows its work.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              {auth ? (
                <LinkButton href={ROLE_HOME[auth.role]} size="lg" className="rounded-full px-7">
                  Open your console
                  <span aria-hidden>→</span>
                </LinkButton>
              ) : (
                <>
                  <LinkButton href="/contact" size="lg" className="rounded-full px-7">
                    Get started
                    <span aria-hidden>→</span>
                  </LinkButton>
                  <LinkButton
                    href="/login"
                    size="lg"
                    variant="outline"
                    className="rounded-full px-7 border-outline-variant bg-surface-container-low/50 backdrop-blur-sm"
                  >
                    Sign in
                  </LinkButton>
                </>
              )}
            </div>

            {/* Proof cluster: faces first, number second. */}
            <div className="mt-10 flex items-center gap-4">
              <ul className="flex -space-x-3">
                {FACES.map((face) => (
                  <li key={face.src}>
                    <Image
                      src={face.src}
                      alt={face.alt}
                      width={face.width}
                      height={face.height}
                      className="h-11 w-11 rounded-full border-2 border-surface object-cover"
                    />
                  </li>
                ))}
              </ul>
              <div>
                <p className="font-display text-body-lg font-bold text-primary">
                  {compactNumber(stats.totalUsers)}+
                </p>
                <p className="text-label-sm text-on-surface-variant">
                  clinicians mentored on the platform
                </p>
              </div>
            </div>
          </Reveal>

          {/* Floating cards repositioned to the right side */}
          <Reveal direction="right" delay={120} className="absolute right-6 top-1/4 hidden lg:block">
            <div className="glass-panel mb-8 rounded-2xl px-5 py-4 shadow-ambient">
              <p className="text-label-sm uppercase tracking-wider text-on-surface-variant">
                Match rate
              </p>
              <p className="font-display text-headline-md font-bold text-primary">{matchRate}%</p>
              <Sparkline className="mt-2 text-secondary" />
            </div>

            <div className="glass-panel rounded-2xl px-5 py-4 shadow-ambient">
              <p className="text-label-sm uppercase tracking-wider text-on-surface-variant">
                At risk today
              </p>
              <p className="font-display text-headline-md font-bold text-primary">
                {snapshot.atRisk}
              </p>
              <p className="text-label-sm text-on-surface-variant">
                of {snapshot.activePairs} active pairs
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Stats, as waypoints along a road rather than a flat number grid ----- */}
      <div className="relative z-10 -mt-10 md:-mt-14">
        <StatsRoad
          stats={[
            { value: `${compactNumber(stats.totalUsers)}+`, label: 'Clinicians on the platform' },
            { value: `${institutions.length}+`, label: 'Partner institutions' },
            { value: programme.activeMentorships.toLocaleString(), label: 'Active mentorships' },
            { value: `${programme.engagementRate}%`, label: 'Active in the last 30 days' },
          ]}
        />
      </div>

      {/* Try the matching engine --------------------------------------------- */}
      <section id="platform" className="mx-auto w-[99%] max-w-none px-gutter py-16 md:px-container-margin">
        <ScaleInSection>
          <KineticText
            text="No black-box score"
            className="text-center text-label-sm uppercase tracking-[0.2em] text-secondary"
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
          <p className="text-label-sm uppercase tracking-wider text-on-surface-variant">
            Trusted by teaching institutions
          </p>
          {institutions.slice(0, 5).map((institution) => (
            <p
              key={institution.id}
              className="font-display text-label-md font-bold uppercase tracking-wide text-on-surface-variant/80"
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
          <KineticText text="The consoles" className="text-label-sm uppercase tracking-[0.2em] text-secondary" />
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
                    <p className="text-label-sm uppercase tracking-wider text-secondary">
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
                  <span aria-hidden>→</span>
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
