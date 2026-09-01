import type { Metadata } from 'next';
import { hydrate } from '@/lib/data/hydrate';
import Image from 'next/image';
import Link from 'next/link';
import { AuroraGlow } from '@/components/marketing/AuroraGlow';
import { HeroCarousel } from '@/components/marketing/HeroCarousel';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import MentorSection from '@/components/marketing/MentorSection';
import { LinkButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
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

const HOW_IT_WORKS: { icon: 'person' | 'diversity_3' | 'handshake' | 'monitor_heart'; title: string; body: string }[] = [
  {
    icon: 'person',
    title: 'Create your account',
    body: 'Sign up as a mentee, mentor or coordinator and verify your email — every account, no exceptions.',
  },
  {
    icon: 'diversity_3',
    title: 'Get matched',
    body: 'The engine ranks candidates on specialty, capacity, language and timezone, and shows its reasoning.',
  },
  {
    icon: 'handshake',
    title: 'Work together',
    body: 'Agenda, notes, sessions and messages live in one shared workspace for the pairing.',
  },
  {
    icon: 'monitor_heart',
    title: 'Track the health score',
    body: 'Cadence, goals and engagement resolve into one number, recomputed every time either of you reads it.',
  },
];

const BENEFITS = [
  'One matching engine, explainable end to end — no black-box score',
  'A shared workspace instead of email and spreadsheets for every pairing',
  'An at-risk queue so a coordinator finds a lapsing pair before it lapses',
  'Two-factor authentication and role-scoped access on every account',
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
  const programme = analytics.programmeStats(ALL_PROGRAMMES);
  const institutions = getInstitutions();
  const publications = institutions.reduce((sum, i) => sum + i.metrics.publicationsYtd, 0);
  const matchRate = institutions[0]!.metrics.residencyMatchRate;

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader signedIn={Boolean(auth)} home={auth ? ROLE_HOME[auth.role] : '/login'} />

      {/* Hero ------------------------------------------------------------- */}
      <section className="relative flex min-h-[600px] items-center overflow-hidden lg:min-h-[750px]">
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

      {/* Floating stat bar --------------------------------------------------- */}
      <div className="relative z-10 mx-auto -mt-14 w-[92%] max-w-5xl px-2 md:-mt-16">
        <Reveal>
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 rounded-3xl border border-outline-variant/30 bg-surface px-8 py-8 shadow-ambient-lg sm:grid-cols-4 md:px-10 md:py-10">
            {[
              { value: `${compactNumber(stats.totalUsers)}+`, label: 'Clinicians on the platform' },
              { value: `${institutions.length}+`, label: 'Partner institutions' },
              { value: programme.activeMentorships.toLocaleString(), label: 'Active mentorships' },
              { value: `${programme.engagementRate}%`, label: 'Active in the last 30 days' },
            ].map((stat) => (
              <div key={stat.label} className="text-center sm:text-left">
                <p className="font-display text-[32px] font-bold leading-none text-primary md:text-[38px]">
                  {stat.value}
                </p>
                <p className="mx-auto mt-2 max-w-[11rem] text-label-sm text-on-surface-variant sm:mx-0">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </Reveal>
      </div>

      {/* GHMe content: What / Vision / Mission --------------------------- */}
      <section className="mx-auto w-[99%] max-w-none px-gutter py-16 md:px-container-margin bg-surface-container-low">
        <div className="mx-auto max-w-4xl">
          <Reveal>
            <h2 className="text-center font-display text-[32px] font-bold text-primary">What is Global Health Mentorships?</h2>
            <p className="mt-4 text-center text-label-sm uppercase tracking-[0.2em] text-secondary">WHAT WE DO</p>
            <p className="mt-2 text-center text-body-lg text-on-surface-variant max-w-2xl mx-auto">
              We provide an online mentorship programme which facilitates focused engagement
              between students and young professionals (SYPs) and experienced global health
              professionals (Mentors).
            </p>
          </Reveal>

          <div className="mt-12 grid gap-8 md:grid-cols-2">
            <Reveal direction="up" delay={100} className="h-full">
              <div className="group h-full rounded-[2rem] bg-surface p-8 transition-all duration-500 hover:-translate-y-2 hover:shadow-[10px_10px_20px_rgba(0,0,0,0.05),-10px_-10px_20px_rgba(255,255,255,0.8)] shadow-[5px_5px_15px_rgba(0,0,0,0.05),-5px_-5px_15px_rgba(255,255,255,0.8)] dark:shadow-[5px_5px_15px_rgba(0,0,0,0.3),-5px_-5px_15px_rgba(255,255,255,0.05)] border border-outline-variant/10">
                <div className="mb-6 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary group-hover:scale-110 transition-transform duration-300">
                  <Icon name="visibility" size={24} />
                </div>
                <h3 className="font-display text-[24px] font-bold text-primary">Our Vision</h3>
                <p className="mt-3 text-body-md leading-relaxed text-on-surface-variant">
                  To make mentoring more visible at the individual, national and global levels; and to
                  provide equitable access to mentoring.
                </p>
              </div>
            </Reveal>

            <Reveal direction="up" delay={200} className="h-full">
              <div className="group h-full rounded-[2rem] bg-surface p-8 transition-all duration-500 hover:-translate-y-2 hover:shadow-[10px_10px_20px_rgba(0,0,0,0.05),-10px_-10px_20px_rgba(255,255,255,0.8)] shadow-[5px_5px_15px_rgba(0,0,0,0.05),-5px_-5px_15px_rgba(255,255,255,0.8)] dark:shadow-[5px_5px_15px_rgba(0,0,0,0.3),-5px_-5px_15px_rgba(255,255,255,0.05)] border border-outline-variant/10">
                <div className="mb-6 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-secondary/10 text-secondary group-hover:scale-110 transition-transform duration-300">
                  <Icon name="rocket_launch" size={24} />
                </div>
                <h3 className="font-display text-[24px] font-bold text-primary">Our Mission</h3>
                <p className="mt-3 text-body-md leading-relaxed text-on-surface-variant">
                  To create and nurture mutually beneficial SYP and Mentor working relationships
                  through active facilitation, knowledge exchange and promotion of international
                  networking.
                </p>
              </div>
            </Reveal>
          </div>
        </div>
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

      {/* How it works ------------------------------------------------------- */}
      <section className="mx-auto w-[99%] max-w-none px-gutter py-16 md:px-container-margin">
        <Reveal>
          <p className="text-center text-label-sm uppercase tracking-[0.2em] text-secondary">
            How it works
          </p>
          <h2 className="mx-auto mt-4 max-w-xl text-center font-display text-[32px] font-bold leading-tight text-primary md:text-[42px]">
            From sign-up to a scored pairing
          </h2>
        </Reveal>

        <ol className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS.map((step, index) => (
            <li key={step.title}>
              <Reveal delay={index * 90} className="h-full text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary text-on-primary">
                  <Icon name={step.icon} size={24} />
                </div>
                <p className="mt-4 text-label-sm font-bold uppercase tracking-wider text-secondary">
                  Step {index + 1}
                </p>
                <h3 className="mt-1 font-display text-body-lg font-bold text-primary">
                  {step.title}
                </h3>
                <p className="mt-2 text-label-md text-on-surface-variant">{step.body}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </section>

      {/* Headline numbers -------------------------------------------------- */}
      <section className="mx-auto w-[99%] max-w-none px-gutter py-14 md:px-container-margin">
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
        className="mx-auto w-[99%] max-w-none px-gutter py-16 md:px-container-margin"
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

      {/* Benefits + product preview ----------------------------------------- */}
      <section className="border-y border-outline-variant/30 bg-surface-container-low py-16">
        <div className="mx-auto grid w-[99%] max-w-none items-center gap-12 px-gutter md:px-container-margin lg:grid-cols-2">
          <Reveal direction="left">
            <p className="text-label-sm uppercase tracking-[0.2em] text-secondary">
              Why programmes switch
            </p>
            <h2 className="mt-4 font-display text-[28px] font-bold leading-tight text-primary md:text-[36px]">
              Built for the pairing, not just the paperwork
            </h2>
            <ul className="mt-8 flex flex-col gap-4">
              {BENEFITS.map((benefit) => (
                <li key={benefit} className="flex items-start gap-3 text-body-md text-on-surface">
                  <Icon
                    name="check_circle"
                    size={20}
                    className="mt-0.5 shrink-0 text-secondary"
                  />
                  {benefit}
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal direction="right">
            <div className="mx-auto max-w-md overflow-hidden rounded-3xl border border-outline-variant/30 bg-surface shadow-ambient-lg">
              <div className="flex items-center gap-1.5 border-b border-outline-variant/20 bg-surface-container-low px-4 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-error/60" aria-hidden />
                <span className="h-2.5 w-2.5 rounded-full bg-secondary/60" aria-hidden />
                <span className="h-2.5 w-2.5 rounded-full bg-primary/40" aria-hidden />
                <span className="ml-3 text-label-sm text-on-surface-variant">
                  Mentorship health
                </span>
              </div>
              <div className="flex items-center gap-5 p-6">
                <svg viewBox="0 0 96 96" width={88} height={88} className="shrink-0 -rotate-90">
                  <circle cx={48} cy={48} r={40} fill="none" stroke="currentColor" strokeWidth={9} className="text-outline-variant/30" />
                  <circle
                    cx={48}
                    cy={48}
                    r={40}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={9}
                    strokeDasharray={2 * Math.PI * 40}
                    strokeDashoffset={2 * Math.PI * 40 * (1 - snapshot.averageHealth / 100)}
                    strokeLinecap="round"
                    className="text-secondary"
                  />
                </svg>
                <div>
                  <p className="font-display text-[32px] font-bold leading-none text-primary">
                    {snapshot.averageHealth}%
                  </p>
                  <p className="mt-1 text-label-sm text-on-surface-variant">
                    {snapshot.healthy} of {snapshot.activePairs} pairs healthy
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 border-t border-outline-variant/20 p-6 pt-5">
                <div className="rounded-2xl bg-surface-container-low p-4">
                  <p className="text-label-sm text-on-surface-variant">At risk</p>
                  <p className="mt-1 font-display text-headline-sm font-bold text-error">
                    {snapshot.atRisk}
                  </p>
                </div>
                <div className="rounded-2xl bg-surface-container-low p-4">
                  <p className="text-label-sm text-on-surface-variant">Active in 30d</p>
                  <p className="mt-1 font-display text-headline-sm font-bold text-primary">
                    {programme.engagementRate}%
                  </p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <MentorSection />

      {/* Outcomes band ----------------------------------------------------- */}
      <section id="outcomes" className="relative overflow-hidden bg-primary py-16 text-on-primary">
        <AuroraGlow />
        <div className="relative mx-auto w-[99%] max-w-none px-gutter md:px-container-margin">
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
        className="mx-auto w-[99%] max-w-none px-gutter py-16 md:px-container-margin"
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
