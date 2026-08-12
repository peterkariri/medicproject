import type { Metadata } from 'next';
import { hydrate } from '@/lib/data/hydrate';
import Image from 'next/image';
import Link from 'next/link';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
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

/**
 * The four capabilities, as photographs rather than glyphs.
 *
 * Each one is a moment from the work the feature describes — a clinician
 * reading a record, a pair talking a case through — because a photograph of
 * the job carries the promise better than an abstract mark of it.
 */
const CAPABILITIES: { photo: Photo; title: string; body: string }[] = [
  {
    photo: PHOTOS.capabilityHealth,
    title: 'Health scoring',
    body: 'Cadence, goals, engagement, recency and reliability resolve into one number per pairing, recomputed on every read.',
  },
  {
    photo: PHOTOS.capabilityMatching,
    title: 'Explainable matching',
    body: 'Specialty, language, capacity and timezone weighed openly — every recommendation shows the reasoning behind it.',
  },
  {
    photo: PHOTOS.capabilityWorkspace,
    title: 'Shared workspace',
    body: 'Agenda, notes and action items in one place, so the next session starts where the last one finished.',
  },
  {
    photo: PHOTOS.capabilityRoadmap,
    title: 'Career roadmap',
    body: 'Milestones from first rotation through to fellowship, tracked against the timeline each mentee actually set.',
  },
];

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

const COMMITMENTS = [
  'Works on the connection the ward actually has',
  'Every score shows its own arithmetic',
  'Language and timezone treated as first-class match criteria',
  'Two-factor authentication on every account',
];

/** Reads cookies and live programme data, so it is always rendered per request. */
export const dynamic = 'force-dynamic';

export default async function LandingPage() {
  await hydrate();

  const auth = await readAuth();
  const snapshot = programmeSnapshot(ALL_PROGRAMMES);
  const stats = analytics.platformStats;
  const programme = analytics.programmeStats;
  const institutions = getInstitutions();
  const publications = institutions.reduce((sum, i) => sum + i.metrics.publicationsYtd, 0);
  const matchRate = institutions[0]!.metrics.residencyMatchRate;

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader signedIn={Boolean(auth)} home={auth ? ROLE_HOME[auth.role] : '/login'} />

      {/* Hero ------------------------------------------------------------- */}
      <section className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute -right-40 -top-48 h-[38rem] w-[38rem] rounded-full bg-primary-fixed/50 blur-3xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-56 -left-40 h-[34rem] w-[34rem] rounded-full bg-secondary-container/30 blur-3xl"
          aria-hidden
        />

        <div className="relative mx-auto grid max-w-content items-center gap-12 px-gutter py-14 md:px-container-margin lg:grid-cols-[1fr_1.05fr] lg:py-20">
          <Reveal direction="left">
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-outline-variant/50 bg-surface-container-low px-4 py-1.5 text-label-sm uppercase tracking-wider text-on-surface-variant">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-secondary" />
              Built with teaching hospitals and their trainees
            </p>

            <h1 className="font-display text-[40px] font-bold leading-[1.06] tracking-tight text-primary md:text-[60px]">
              Global Health Mentorships
            </h1>

            <p className="mt-6 max-w-md text-body-lg text-on-surface-variant">
              “Every great achiever is inspired by a great mentor.” — Lailah Gifty Akita.
              We provide an online mentorship programme that facilitates focused engagement
              between students and young professionals and experienced global health professionals.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              {auth ? (
                <LinkButton href={ROLE_HOME[auth.role]} size="lg" className="rounded-full px-7">
                  Open your console
                  <span aria-hidden>→</span>
                </LinkButton>
              ) : (
                <>
                  <LinkButton href="/signup" size="lg" className="rounded-full px-7">
                    Get started
                    <span aria-hidden>→</span>
                  </LinkButton>
                  <LinkButton
                    href="/login"
                    size="lg"
                    variant="outline"
                    className="rounded-full px-7"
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

          <Reveal direction="right" delay={120} className="relative">
            <div className="relative overflow-hidden rounded-[2rem] shadow-ambient-lg">
              <Image
                src={PHOTOS.heroCollaboration.src}
                alt={PHOTOS.heroCollaboration.alt}
                width={PHOTOS.heroCollaboration.width}
                height={PHOTOS.heroCollaboration.height}
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                /* The frame is fixed and the focal point sits above centre:
                   the source is a tall portrait, and a centred crop loses the
                   senior clinician's face off the top edge. */
                className="h-[420px] w-full object-cover object-[center_30%] sm:h-[520px] lg:h-[660px]"
              />
              {/* Grounds the floating cards against a light photo. */}
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-primary/25 via-transparent to-transparent"
                aria-hidden
              />
            </div>

            <div className="glass-panel absolute -left-3 top-6 hidden rounded-2xl px-5 py-4 shadow-ambient sm:block md:left-6">
              <p className="text-label-sm uppercase tracking-wider text-on-surface-variant">
                Match rate
              </p>
              <p className="font-display text-headline-md font-bold text-primary">{matchRate}%</p>
              <Sparkline className="mt-2 text-secondary" />
            </div>

            <div className="glass-panel absolute -bottom-5 right-4 hidden rounded-2xl px-5 py-4 shadow-ambient sm:block">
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

      {/* GHMe content: What / Vision / Mission --------------------------- */}
      <section className="mx-auto max-w-content px-gutter py-12 md:px-container-margin bg-surface-container-low">
        <div className="mx-auto max-w-3xl">
          <Reveal>
            <h2 className="text-center font-display text-[28px] font-bold text-primary">What is Global Health Mentorships?</h2>
            <p className="mt-4 text-center text-body-md text-on-surface-variant">WHAT WE DO</p>
            <p className="mt-2 text-center text-body-md text-on-surface-variant">
              We provide an online mentorship programme which facilitates focused engagement
              between students and young professionals (SYPs) and experienced global health
              professionals (Mentors).
            </p>

            <h3 className="mt-6 font-display text-body-lg font-bold text-primary">Our Vision</h3>
            <p className="text-body-md text-on-surface-variant">
              To make mentoring more visible at the individual, national and global levels; and to
              provide equitable access to mentoring.
            </p>

            <h3 className="mt-4 font-display text-body-lg font-bold text-primary">Our Mission</h3>
            <p className="text-body-md text-on-surface-variant">
              To create and nurture mutually beneficial SYP and Mentor working relationships
              through active facilitation, knowledge exchange and promotion of international
              networking.
            </p>
          </Reveal>
        </div>
      </section>

      {/* Trust strip ------------------------------------------------------ */}
      <section className="border-y border-outline-variant/30 bg-surface-container-low">
        <div className="mx-auto flex max-w-content flex-wrap items-center justify-center gap-x-10 gap-y-4 px-gutter py-6 md:justify-between md:px-container-margin">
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

      {/* Headline numbers -------------------------------------------------- */}
      <section className="mx-auto max-w-content px-gutter py-14 md:px-container-margin">
        <ul className="grid gap-8 text-center sm:grid-cols-3">
          {[
            { value: `${snapshot.activePairs}`, label: 'Active mentorships being scored' },
            { value: `${programme.engagementRate}%`, label: 'Pairs active in the last 30 days' },
            { value: `${snapshot.averageHealth}`, label: 'Average mentorship health score' },
          ].map((stat, index) => (
            <li key={stat.label}>
              <Reveal delay={index * 90}>
                <p className="font-display text-[44px] font-bold leading-none text-primary md:text-[56px]">
                  {stat.value}
                </p>
                <p className="mx-auto mt-3 max-w-[15rem] text-label-md text-on-surface-variant">
                  {stat.label}
                </p>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      {/* Capabilities ------------------------------------------------------ */}
      <section
        id="platform"
        className="mx-auto max-w-content px-gutter py-16 md:px-container-margin"
      >
        <Reveal>
          <p className="text-center text-label-sm uppercase tracking-[0.2em] text-secondary">
            What the platform does
          </p>
          <h2 className="mx-auto mt-4 max-w-2xl text-center font-display text-[32px] font-bold leading-tight text-primary md:text-[42px]">
            Four systems, one scoreboard
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-center text-body-md text-on-surface-variant">
            Each one feeds the same score, so a change anywhere shows up everywhere it matters.
          </p>
        </Reveal>

        <ul className="mt-12 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {CAPABILITIES.map((capability, index) => (
            <li key={capability.title}>
              <Reveal delay={index * 90} className="h-full">
                <article className="lift group h-full overflow-hidden rounded-3xl border border-outline-variant/40 bg-surface-container-lowest shadow-sm hover:shadow-ambient">
                  <div className="relative overflow-hidden">
                    <Image
                      src={capability.photo.src}
                      alt={capability.photo.alt}
                      width={capability.photo.width}
                      height={capability.photo.height}
                      sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw"
                      className={cn(
                        'aspect-[4/3] w-full object-cover transition-transform duration-700 group-hover:scale-105',
                        capability.photo.focal,
                      )}
                    />
                    <span className="absolute left-4 top-4 rounded-full bg-surface/90 px-3 py-1 font-display text-label-sm font-bold text-primary backdrop-blur">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="p-6">
                    <h3 className="font-display text-body-lg font-bold text-primary">
                      {capability.title}
                    </h3>
                    <p className="mt-2 text-label-md text-on-surface-variant">{capability.body}</p>
                  </div>
                </article>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      {/* Programmes split -------------------------------------------------- */}
      <section
        id="programmes"
        className="border-y border-outline-variant/30 bg-surface-container-low py-16"
      >
        <div className="mx-auto grid max-w-content items-center gap-12 px-gutter md:px-container-margin lg:grid-cols-2">
          <Reveal direction="left" className="relative">
            <div className="overflow-hidden rounded-[2rem] shadow-ambient">
              <Image
                src={PHOTOS.communityCare.src}
                alt={PHOTOS.communityCare.alt}
                width={PHOTOS.communityCare.width}
                height={PHOTOS.communityCare.height}
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>

            {/* The overlay panel is the programme view in miniature — real
                numbers from the same source the coordinator console reads. */}
            <div className="glass-panel mx-4 -mt-16 rounded-2xl p-5 shadow-ambient sm:absolute sm:-bottom-8 sm:left-6 sm:mt-0 sm:w-72">
              <p className="text-label-sm uppercase tracking-wider text-on-surface-variant">
                Programme overview
              </p>
              <ul className="mt-4 flex flex-col gap-3">
                {[
                  { label: 'Healthy pairs', value: snapshot.healthy, of: snapshot.activePairs, tone: 'bg-secondary' },
                  { label: 'Needs attention', value: snapshot.atRisk, of: snapshot.activePairs, tone: 'bg-risk' },
                  { label: 'Mentors engaged', value: snapshot.mentors, of: stats.totalUsers, tone: 'bg-primary' },
                ].map((row) => (
                  <li key={row.label}>
                    <div className="flex items-baseline justify-between text-label-sm">
                      <span className="text-on-surface-variant">{row.label}</span>
                      <span className="font-display font-bold text-primary">{row.value}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-container-highest">
                      <div
                        className={`h-full rounded-full ${row.tone}`}
                        style={{
                          width: `${row.of ? Math.min(100, Math.round((row.value / row.of) * 100)) : 0}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>

          <Reveal direction="right" delay={100}>
            <p className="text-label-sm uppercase tracking-[0.2em] text-secondary">Why GHMP</p>
            <h2 className="mt-4 font-display text-[32px] font-bold leading-tight text-primary md:text-[42px]">
              Built for the realities of clinical training
            </h2>
            <p className="mt-4 max-w-lg text-body-md text-on-surface-variant">
              Mentorship fails quietly — a missed session, then a missed month. The score is there
              to make the quiet part loud enough to act on, while it is still a conversation rather
              than a lost trainee.
            </p>

            <ul className="mt-8 grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {COMMITMENTS.map((commitment, index) => (
                <li key={commitment} className="flex gap-3">
                  <span
                    aria-hidden
                    className="mt-0.5 font-display text-label-sm font-bold text-secondary"
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="text-label-md text-on-surface">{commitment}</span>
                </li>
              ))}
            </ul>

            <dl className="mt-10 grid grid-cols-2 gap-6 border-t border-outline-variant/40 pt-8 sm:grid-cols-4">
              {[
                { value: compactNumber(stats.totalUsers), label: 'Clinicians' },
                { value: String(stats.activeInstitutions), label: 'Institutions' },
                { value: compactNumber(publications), label: 'Publications' },
                { value: `${matchRate}%`, label: 'Match rate' },
              ].map((stat) => (
                <div key={stat.label}>
                  <dt className="text-label-sm uppercase tracking-wider text-on-surface-variant">
                    {stat.label}
                  </dt>
                  <dd className="font-display text-headline-md font-bold text-primary">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>
      </section>

      {/* Outcomes band ----------------------------------------------------- */}
      <section id="outcomes" className="bg-primary py-16 text-on-primary">
        <div className="mx-auto max-w-content px-gutter md:px-container-margin">
          <Reveal>
            <h2 className="mx-auto max-w-2xl text-center font-display text-[28px] font-bold leading-tight md:text-[36px]">
              What a scored programme looks like after a year
            </h2>
          </Reveal>

          <dl className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { value: compactNumber(stats.totalUsers), label: 'Clinicians on the platform' },
              { value: programme.activeMentorships.toLocaleString(), label: 'Active mentorships' },
              { value: compactNumber(publications), label: 'Publications this year' },
              { value: `${matchRate}%`, label: 'Residency match rate' },
            ].map((stat, index) => (
              <Reveal key={stat.label} delay={index * 90}>
                <div className="border-t border-on-primary/25 pt-5">
                  <dd className="font-display text-[44px] font-bold leading-none">{stat.value}</dd>
                  <dt className="mt-3 text-label-md opacity-80">{stat.label}</dt>
                </div>
              </Reveal>
            ))}
          </dl>
        </div>
      </section>

      {/* Consoles ---------------------------------------------------------- */}
      <section
        id="consoles"
        className="mx-auto max-w-content px-gutter py-16 md:px-container-margin"
      >
        <Reveal>
          <p className="text-label-sm uppercase tracking-[0.2em] text-secondary">The consoles</p>
          <h2 className="mt-4 max-w-xl font-display text-[32px] font-bold leading-tight text-primary md:text-[42px]">
            Built for both sides of the pairing
          </h2>
        </Reveal>

        <ul className="mt-12 grid gap-6 md:grid-cols-2">
          {CONSOLES.map((console, index) => (
            <li key={console.title}>
              <Reveal direction={index === 0 ? 'left' : 'right'} className="h-full">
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
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      {/* Voice -------------------------------------------------------------- */}
      <section className="border-y border-outline-variant/30 bg-surface-container-low py-16">
        <div className="mx-auto max-w-content px-gutter md:px-container-margin">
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
      <section id="start" className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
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
            {/* Navy wash: the photograph is atmosphere, the words are the point. */}
            <div className="absolute inset-0 bg-primary/85" aria-hidden />
            <div className="relative px-8 py-16 text-center text-on-primary md:py-20">
              <h2 className="mx-auto max-w-2xl font-display text-[32px] font-bold leading-tight md:text-[42px]">
                Start in under two minutes
              </h2>
              <p className="mx-auto mt-4 max-w-md text-body-md opacity-85">
                Pick your role, verify your email, open your console.
              </p>
              <div className="mt-9 flex flex-wrap justify-center gap-3">
                <LinkButton href="/signup" size="lg" variant="inverse" className="rounded-full px-7">
                  Create account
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
