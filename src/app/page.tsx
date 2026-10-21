import type { Metadata } from 'next';
import { hydrate } from '@/lib/data/hydrate';
import Image from 'next/image';
import Link from 'next/link';
import { PairingGlobe } from '@/components/marketing/PairingGlobe';
import { MatchDemo } from '@/components/marketing/MatchDemo';
import { MATCH_WEIGHTS } from '@/lib/matching';
import MentorSection from '@/components/marketing/MentorSection';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { StatsRoad } from '@/components/marketing/StatsRoad';
import { LinkButton } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { analytics } from '@/lib/db';
import { compactNumber } from '@/lib/format';
import { FACES, PHOTOS, type Photo } from '@/lib/photos';
import { cohortStage } from '@/lib/site';
import { PARTNERS } from '@/content/partnerships';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'Global Health Mentorships — Mentorship across borders',
  absoluteTitle: true,
  description:
    'Online global health mentorship since 2015: students and young professionals paired with experienced mentors in other countries, in a five-month programme.',
  path: '/',
});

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

/**
 * Served from the CDN and rebuilt at most hourly, rather than rendered for
 * every visitor: nothing on it is per-person any more (the header learns
 * whether you're signed in in the browser), the community count moves slowly,
 * and the cohort stage changes on calendar days. An hour is the most either
 * can lag.
 */
export const revalidate = 3600;

export default async function LandingPage() {
  try {
    // The one table the page reads: people, for the community count.
    // Non-fatal — a database blip drops that one figure, never the page.
    await hydrate(['people']);
  } catch (error) {
    console.warn('[LandingPage] hydrate failed, rendering without the community count:', error);
  }

  const stage = cohortStage();
  const stats = analytics.platformStats;
  const partnerNames = [...new Set(PARTNERS.map((p) => p.short).filter((s): s is string => Boolean(s)))];

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />

      {/* Hero: the one orchestrated moment on the site. The globe turns to
          each pair of cities as an arc draws a mentor to a mentee across a
          border — the logo's own globe, doing what the programme does. The
          headline is static so it is the largest contentful paint, never
          waiting on the canvas. */}
      <section className="relative isolate overflow-hidden bg-[rgb(var(--brand-night))] text-white">
        {/* The people, on the left, inside a curve that answers the globe's:
            a mentor working through something with a younger colleague. The
            curve bulges right on wide screens and sweeps across the bottom on
            phones; a thin teal rim traces it. The headline sits low, over the
            darkened lower part, so the faces above it stay clear. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[460px] bg-[rgb(var(--brand-blue)/0.55)] [clip-path:ellipse(151%_101%_at_0%_0%)] sm:h-[520px] lg:inset-y-0 lg:right-auto lg:h-auto lg:w-[58%] lg:[clip-path:ellipse(100.35%_86%_at_0%_50%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[460px] overflow-hidden [clip-path:ellipse(150%_100%_at_0%_0%)] sm:h-[520px] lg:inset-y-0 lg:right-auto lg:h-auto lg:w-[58%] lg:[clip-path:ellipse(100%_85.6%_at_0%_50%)]"
        >
          <div className="hero-parallax absolute inset-x-0 -bottom-[12%] -top-[12%]">
            <div className="hero-drift absolute inset-0">
              <Image
                src={PHOTOS.heroCollaboration.src}
                alt=""
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="object-cover object-[62%_0%]"
              />
            </div>
          </div>
          {/* Night washes: heavy where the text sits, light where the faces are. */}
          <div className="absolute inset-0 bg-gradient-to-t from-[rgb(var(--brand-night))] via-[rgb(var(--brand-night)/0.55)] to-[rgb(var(--brand-night)/0.05)]" />
          <div className="absolute inset-0 bg-gradient-to-r from-[rgb(var(--brand-night)/0.6)] to-transparent" />
        </div>

        <div className="mx-auto grid max-w-content items-center gap-6 px-gutter pb-16 pt-60 sm:pt-72 md:px-container-margin lg:min-h-[760px] lg:grid-cols-[1fr_1.05fr] lg:gap-0 lg:pb-20 lg:pt-20">
          <div className="relative z-10 max-w-xl lg:self-end">
            <h1 className="font-display text-[44px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[56px] lg:text-[76px]">
              Mentorship across borders
            </h1>
            <p className="mt-6 max-w-[38ch] text-body-lg leading-relaxed text-white/85">
              Since 2015, Global Health Mentorships has paired students and young professionals in
              global health with experienced mentors in other countries — online, through a
              five-month programme run entirely by volunteers.
            </p>

            {/* The same for everyone, so the page can be cached; members
                reach their dashboard from the header. Side by side at every
                width: on a phone, two equal halves rather than a stack. */}
            <div className="mt-9 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
              <LinkButton
                href="/contact"
                variant="accent"
                size="md"
                className="w-full whitespace-nowrap rounded-full py-3 sm:w-auto sm:px-7"
              >
                How to apply
              </LinkButton>
              <LinkButton
                href="/team"
                size="md"
                variant="outline"
                className="w-full whitespace-nowrap rounded-full border-white/40 py-3 text-white hover:bg-white/10 sm:w-auto sm:px-7"
              >
                Meet the team
              </LinkButton>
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
          <div className="hero-globe relative -mx-gutter aspect-square lg:-mr-[28%] lg:ml-0">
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
            // If the count couldn't load, another true figure stands in
            // rather than "0+": the page is cached for an hour, so a blip
            // would otherwise linger.
            stats.totalUsers > 0
              ? { value: `${compactNumber(stats.totalUsers)}+`, label: 'Mentors and SYPs in the community' }
              : { value: `${PARTNERS.length}`, label: 'Partner organisations and networks' },
            { value: '5 months', label: 'Of structured mentorship each cohort' },
            { value: '6', label: 'Cohorts graduated before 2026–27' },
          ]}
        />
      </div>

      {/* Try the matching engine --------------------------------------------- */}
      <section id="platform" className="mx-auto w-[99%] max-w-none px-gutter py-16 md:px-container-margin">
        <Reveal>
          <h2 className="mx-auto max-w-xl text-center font-display text-[32px] font-bold leading-tight text-primary md:text-[42px]">
            Every match shows its reasoning
          </h2>
        </Reveal>
        <Reveal className="mt-10">
          <MatchDemo weights={MATCH_WEIGHTS} />
        </Reveal>
      </section>

      {/* Partner strip: the organisations GHMe actually works with, from the
          same list as /partnerships. This used to read "Trusted by teaching
          institutions" over the seed data's Johns Hopkins, Mass General and
          UCSF — an endorsement none of them gave. */}
      <section className="border-y border-outline-variant/30 bg-surface-container-low">
        <div className="mx-auto flex w-[99%] max-w-none flex-wrap items-center justify-center gap-x-8 gap-y-3 px-gutter py-6 md:px-container-margin">
          <p className="text-label-sm text-on-surface-variant">In partnership with</p>
          {partnerNames.map((name) => (
            <p key={name} className="font-display text-label-md font-bold text-on-surface-variant/80">
              {name}
            </p>
          ))}
          <Link href="/partnerships" className="text-label-sm font-semibold text-secondary hover:underline">
            All partners
          </Link>
        </div>
      </section>

      <MentorSection />

      {/* Consoles ---------------------------------------------------------- */}
      <section
        id="consoles"
        className="mx-auto w-[99%] max-w-none px-gutter py-16 md:px-container-margin"
      >
        <Reveal>
          <h2 className="max-w-xl font-display text-[32px] font-bold leading-tight text-primary md:text-[42px]">
            Built for both sides of the pairing
          </h2>
        </Reveal>

        <ul className="mt-12 grid gap-6 [perspective:1200px] md:grid-cols-2">
          {CONSOLES.map((console, index) => (
            <li key={console.title}>
              <Reveal delay={index * 120} className="h-full">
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
            <div className="relative px-8 py-16 text-center text-on-primary [perspective:1200px] md:py-20">
              <Reveal>
                <h2 className="mx-auto max-w-2xl font-display text-[32px] font-bold leading-tight md:text-[42px]">
                  Apply in under two minutes
                </h2>
              </Reveal>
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
