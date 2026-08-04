import type { Metadata } from 'next';
import { hydrate } from '@/lib/data/hydrate';
import Image from 'next/image';
import Link from 'next/link';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { LinkButton } from '@/components/ui/Button';
import { Icon, type IconName } from '@/components/ui/Icon';
import { readAuth } from '@/lib/auth/session';
import { analytics, getInstitutions, programmeSnapshot } from '@/lib/db';
import { compactNumber } from '@/lib/format';
import { ROLE_HOME } from '@/lib/roles';

export const metadata: Metadata = {
  title: 'GHMP — Mentorship you can measure',
  description:
    'Mentorship health scoring, explainable matching and career roadmaps for clinical training programmes.',
};

const FEATURES: { image: string; alt: string; title: string; body: string }[] = [
  {
    image: '/images/feature-health.svg',
    alt: 'A mentorship health score ring at 95 percent',
    title: 'Health scoring',
    body: 'One number per pairing, derived live.',
  },
  {
    image: '/images/feature-matching.svg',
    alt: 'Two clinicians matched at 96 percent compatibility',
    title: 'Explainable matching',
    body: 'Every match shows its reasoning.',
  },
  {
    image: '/images/feature-workspace.svg',
    alt: 'A shared session workspace with agenda items',
    title: 'Shared workspace',
    body: 'Agenda, notes and actions in one place.',
  },
  {
    image: '/images/feature-roadmap.svg',
    alt: 'A career roadmap climbing through milestones',
    title: 'Career roadmap',
    body: 'Milestones tracked to fellowship.',
  },
];

const CONSOLES: { image: string; alt: string; title: string; points: string[] }[] = [
  {
    image: '/images/console-clinician.svg',
    alt: 'Mentee and mentor consoles',
    title: 'Mentees & mentors',
    points: ['Live health score', 'Goals and milestones', 'Sessions and messages'],
  },
  {
    image: '/images/console-programme.svg',
    alt: 'Programme and institution consoles',
    title: 'Programmes & institutions',
    points: ['At-risk queue', 'One-click intervention', 'Cohort outcomes'],
  },
];

const STEPS: { icon: IconName; title: string; body: string }[] = [
  { icon: 'diversity_3', title: 'Match', body: 'Pair on specialty, language and capacity.' },
  { icon: 'video_chat', title: 'Meet', body: 'Sessions logged, agendas kept.' },
  { icon: 'monitor_heart', title: 'Measure', body: 'Health moves with every action.' },
];

/** Reads cookies and live programme data, so it is always rendered per request. */
export const dynamic = 'force-dynamic';

export default async function LandingPage() {
  await hydrate();

  const auth = await readAuth();
  const snapshot = programmeSnapshot();
  const stats = analytics.platformStats;
  const institutions = getInstitutions();

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader signedIn={Boolean(auth)} home={auth ? ROLE_HOME[auth.role] : '/login'} />

      {/* Hero ------------------------------------------------------------- */}
      <section className="relative overflow-hidden border-b border-outline-variant/30">
        <div
          className="pointer-events-none absolute -right-40 -top-48 h-[38rem] w-[38rem] rounded-full bg-primary-fixed/50 blur-3xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-56 -left-40 h-[34rem] w-[34rem] rounded-full bg-secondary-container/30 blur-3xl"
          aria-hidden
        />

        <div className="relative mx-auto grid max-w-content items-center gap-12 px-gutter py-16 md:px-container-margin lg:grid-cols-[1fr_1.05fr] lg:py-24">
          <Reveal direction="left">
            <h1 className="text-headline-lg text-primary md:text-display-lg">
              Mentorship you can{' '}
              <span className="relative whitespace-nowrap text-secondary">
                measure
                <span
                  className="absolute inset-x-0 -bottom-1 h-2 rounded-full bg-secondary-container/70"
                  aria-hidden
                />
              </span>
            </h1>
            <p className="mt-5 max-w-md text-body-lg text-on-surface-variant">
              Score every pairing. Match with reasoning. Track the career that follows.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              {auth ? (
                <LinkButton href={ROLE_HOME[auth.role]} size="lg">
                  Open your console
                  <Icon name="arrow_forward" size={18} />
                </LinkButton>
              ) : (
                <>
                  <LinkButton href="/signup" size="lg">
                    Get started
                    <Icon name="arrow_forward" size={18} />
                  </LinkButton>
                  <LinkButton href="/login" size="lg" variant="outline">
                    Sign in
                  </LinkButton>
                </>
              )}
            </div>

            <dl className="mt-10 grid max-w-md grid-cols-3 gap-6">
              {[
                { label: 'Clinicians', value: compactNumber(stats.totalUsers) },
                { label: 'Institutions', value: String(stats.activeInstitutions) },
                { label: 'Match rate', value: '98.2%' },
              ].map((item) => (
                <div key={item.label}>
                  <dt className="text-label-sm uppercase tracking-wider text-on-surface-variant">
                    {item.label}
                  </dt>
                  <dd className="text-headline-md text-primary">{item.value}</dd>
                </div>
              ))}
            </dl>
          </Reveal>

          <Reveal direction="right" delay={120} className="relative">
            <Image
              src="/images/hero.svg"
              alt="A clinician reviewing live mentorship health data"
              width={880}
              height={660}
              priority
              className="w-full rounded-3xl shadow-ambient-lg"
            />
            <div className="glass-panel absolute -bottom-6 left-4 hidden rounded-2xl px-5 py-4 shadow-ambient sm:block">
              <p className="text-label-sm uppercase tracking-wider text-on-surface-variant">
                At risk today
              </p>
              <p className="text-headline-md text-primary">{snapshot.atRisk}</p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Features --------------------------------------------------------- */}
      <section id="platform" className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <Reveal>
          <h2 className="mb-10 max-w-xl text-headline-lg text-primary">
            Four systems, one scoreboard
          </h2>
        </Reveal>

        <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {FEATURES.map((feature, index) => (
            <li key={feature.title}>
              <Reveal delay={index * 90} className="h-full">
                <article className="glass-panel h-full overflow-hidden rounded-3xl shadow-sm transition-shadow hover:shadow-ambient">
                  <Image
                    src={feature.image}
                    alt={feature.alt}
                    width={480}
                    height={300}
                    className="h-40 w-full object-cover"
                  />
                  <div className="p-5">
                    <h3 className="text-body-lg font-semibold text-primary">{feature.title}</h3>
                    <p className="mt-1 text-label-md text-on-surface-variant">{feature.body}</p>
                  </div>
                </article>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      {/* How it works ----------------------------------------------------- */}
      <section className="border-y border-outline-variant/30 bg-surface-container-low py-16">
        <div className="mx-auto max-w-content px-gutter md:px-container-margin">
          <ul className="grid gap-6 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title}>
                <Reveal delay={index * 120}>
                  <div className="glass-panel flex items-start gap-4 rounded-3xl p-6">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-on-primary">
                      <Icon name={step.icon} />
                    </span>
                    <div>
                      <h3 className="text-body-lg font-semibold text-primary">{step.title}</h3>
                      <p className="text-label-md text-on-surface-variant">{step.body}</p>
                    </div>
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Stats band ------------------------------------------------------- */}
      <section id="outcomes" className="bg-primary py-14 text-on-primary">
        <div className="mx-auto grid max-w-content gap-8 px-gutter md:grid-cols-4 md:px-container-margin">
          {[
            { icon: 'group' as IconName, value: compactNumber(stats.totalUsers), label: 'Clinicians' },
            {
              icon: 'handshake' as IconName,
              value: analytics.programmeStats.activeMentorships.toLocaleString(),
              label: 'Mentorships',
            },
            {
              icon: 'menu_book' as IconName,
              value: institutions.reduce((sum, i) => sum + i.metrics.publicationsYtd, 0).toLocaleString(),
              label: 'Publications',
            },
            {
              icon: 'workspace_premium' as IconName,
              value: `${institutions[0]!.metrics.residencyMatchRate}%`,
              label: 'Match rate',
            },
          ].map((stat, index) => (
            <Reveal key={stat.label} delay={index * 90}>
              <div className="text-center">
                <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-on-primary/10">
                  <Icon name={stat.icon} />
                </span>
                <p className="text-display-lg leading-none">{stat.value}</p>
                <p className="mt-2 text-label-md opacity-80">{stat.label}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Consoles --------------------------------------------------------- */}
      <section id="consoles" className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <Reveal>
          <h2 className="mb-10 text-headline-lg text-primary">Built for both sides</h2>
        </Reveal>

        <ul className="grid gap-6 md:grid-cols-2">
          {CONSOLES.map((console, index) => (
            <li key={console.title}>
              <Reveal direction={index === 0 ? 'left' : 'right'} className="h-full">
                <article className="glass-panel h-full overflow-hidden rounded-3xl shadow-sm">
                  <Image
                    src={console.image}
                    alt={console.alt}
                    width={560}
                    height={220}
                    className="aspect-[560/220] w-full object-cover"
                  />
                  <div className="p-6">
                    <h3 className="mb-3 text-headline-md text-primary">{console.title}</h3>
                    <ul className="flex flex-col gap-2">
                      {console.points.map((point) => (
                        <li key={point} className="flex items-center gap-2 text-label-md text-on-surface">
                          <Icon name="check_circle" size={16} className="text-secondary" filled />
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

      {/* Voice ------------------------------------------------------------ */}
      <section className="border-y border-outline-variant/30 bg-surface-container-low py-16">
        <div className="mx-auto max-w-content px-gutter md:px-container-margin">
          <Reveal>
            <figure className="glass-panel mx-auto max-w-3xl rounded-3xl p-8 text-center shadow-sm">
              <Icon name="format_quote" className="mx-auto mb-4 text-outline-variant" />
              <blockquote className="text-headline-md text-primary">
                “The score turned a vague worry into a scheduled conversation the same afternoon.”
              </blockquote>
              <figcaption className="mt-4 text-label-md text-on-surface-variant">
                Dr. Priya Raman · Programme Coordinator
              </figcaption>
            </figure>
          </Reveal>
        </div>
      </section>

      {/* CTA -------------------------------------------------------------- */}
      <section id="start" className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl bg-primary px-8 py-14 text-center text-on-primary">
            <div
              className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-on-primary/10 blur-3xl"
              aria-hidden
            />
            <div className="relative">
              <h2 className="mx-auto max-w-xl text-headline-lg">Start in under two minutes</h2>
              <p className="mx-auto mt-3 max-w-md text-body-md opacity-80">
                Pick your role, verify your email, open your console.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <LinkButton href="/signup" size="lg" variant="secondary">
                  Create account
                </LinkButton>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-lg border border-on-primary/30 px-6 py-3 text-label-md text-on-primary transition-colors hover:bg-on-primary/10"
                >
                  Sign in
                  <Icon name="arrow_forward" size={16} />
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
