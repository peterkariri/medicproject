import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { AuroraGlow } from '@/components/marketing/AuroraGlow';
import { CurtainReveal } from '@/components/marketing/CurtainReveal';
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
  title: 'Get involved — Global Health Mentorships',
  description: 'Apply as a mentor or as a student / young professional (SYP) for the five-month mentoring programme.',
};

export const dynamic = 'force-dynamic';

const MENTOR_POINTS = [
  'Guide a group of 2–4 students and young professionals through a five-month facilitated mentorship',
  'Exchange fresh perspectives with practitioners and peers across the global health field',
  'A monthly platform for research groups, project teams and new interventions with younger colleagues',
];

const MENTOR_REQUIREMENTS = [
  'At least 5 years of global health work experience',
  'Comfortable working across cultural contexts and disciplines',
  'Can commit roughly 8 hours a month over the 5-month cycle',
];

const SYP_POINTS = [
  'Structured access to senior colleagues and peers, inside and beyond your area of interest',
  'Career advice from mentors who have been exactly where you are',
  'A 5-month platform to start research groups, projects and interventions of your own',
];

const MODULES = [
  { month: '1', title: 'Getting Started' },
  { month: '2', title: 'Critical Thinking & Analysis in Global Health' },
  { month: '3', title: 'Presentation Skills, Leadership & Networking' },
  { month: '4', title: 'Global Health Challenges' },
  { month: '5', title: 'Launching Your Career' },
];

// The real weighted factors the matching engine scores — see MATCH_WEIGHTS
// in src/lib/matching.ts. Kept in sync with the algorithm on purpose: this
// page used to list factors (skills/qualifications, personality fit) the
// engine never actually reads.
const MATCH_FACTORS = [
  { icon: 'target' as const, label: 'Clinical specialty match', weight: '30%' },
  { icon: 'diversity_3' as const, label: 'Shared research and professional interests', weight: '25%' },
  { icon: 'group' as const, label: "Mentor's current capacity and availability", weight: '20%' },
  { icon: 'menu_book' as const, label: 'A shared working language', weight: '15%' },
  { icon: 'public' as const, label: 'Time zone overlap', weight: '10%' },
];

export default async function ProgramsPage() {
  const auth = await readAuth();

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader signedIn={Boolean(auth)} home={auth ? ROLE_HOME[auth.role] : '/login'} />

      <section className="relative overflow-hidden border-b border-outline-variant/30">
        <PhotoBand photo={PHOTOS.capabilityRoadmap} overlayClassName="bg-gradient-to-r from-surface/90 via-surface/45 to-transparent" priority />
        <div className="relative mx-auto max-w-content px-gutter py-16 md:px-container-margin md:py-20">
          <Reveal>
            <KineticText text="Get involved" className="text-label-sm uppercase tracking-[0.2em] text-secondary" />
            <h1 className="mt-4 max-w-2xl font-display text-[36px] font-bold leading-tight text-primary md:text-[48px]">
              Two ways in: mentor, or SYP
            </h1>
            <p className="mt-5 max-w-xl text-body-lg text-on-surface-variant">
              Every cohort runs the same five-month cycle for both sides of the pairing —
              structured groups, monthly modules, and a facilitation team supporting the
              relationship throughout, not just at the introduction.
            </p>
          </Reveal>
        </div>
      </section>

      {/* The five modules */}
      <section className="border-b border-outline-variant/30 bg-surface-container-low py-14">
        <div className="mx-auto max-w-content px-gutter md:px-container-margin">
          <Reveal>
            <KineticText text="One cycle, five months" className="text-label-sm uppercase tracking-[0.2em] text-secondary" />
          </Reveal>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {MODULES.map((module, index) => (
              <Reveal key={module.month} delay={index * 60}>
                <li className="h-full rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5">
                  <p className="font-display text-[28px] font-bold leading-none text-primary/30">
                    {module.month.padStart(2, '0')}
                  </p>
                  <p className="mt-3 text-label-md font-semibold text-on-surface">{module.title}</p>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* Mentor track */}
      <section className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr]">
          <Reveal direction="left">
            <KineticText text="For mentors" className="text-label-sm uppercase tracking-[0.2em] text-secondary" />
            <h2 className="mt-3 font-display text-[28px] font-bold leading-tight text-primary md:text-[34px]">
              Mentor a small group for one cycle
            </h2>
            <p className="mt-4 text-body-md text-on-surface-variant">
              We refer to mentors as established global health professionals — people with
              enough runway in the field to guide someone just starting theirs.
            </p>
            <ul className="mt-6 flex flex-col gap-3">
              {MENTOR_POINTS.map((point) => (
                <li key={point} className="flex gap-3 text-label-md text-on-surface">
                  <Icon name="check_circle" size={18} className="mt-0.5 shrink-0 text-secondary" />
                  {point}
                </li>
              ))}
            </ul>
            <div className="mt-8">
              <LinkButton href="/contact" size="lg" className="rounded-full px-7">
                Apply as a mentor
                <span aria-hidden>→</span>
              </LinkButton>
            </div>
          </Reveal>

          <Reveal direction="right">
            <div className="overflow-hidden rounded-3xl border border-outline-variant/30 bg-surface-container-lowest">
              <Image
                src={PHOTOS.consoleClinicians.src}
                alt={PHOTOS.consoleClinicians.alt}
                width={PHOTOS.consoleClinicians.width}
                height={PHOTOS.consoleClinicians.height}
                sizes="(max-width: 1024px) 100vw, 40vw"
                className={cn('aspect-[16/9] w-full object-cover', PHOTOS.consoleClinicians.focal ?? 'object-center')}
              />
              <div className="p-7">
                <h3 className="font-display text-body-lg font-bold text-primary">What we look for</h3>
                <ul className="mt-4 flex flex-col gap-3">
                  {MENTOR_REQUIREMENTS.map((req) => (
                    <li key={req} className="flex gap-3 text-label-md text-on-surface-variant">
                      <Icon name="star" size={16} className="mt-1 shrink-0 text-primary" />
                      {req}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* SYP track */}
      <section className="border-y border-outline-variant/30 bg-surface-container-low py-16">
        <div className="mx-auto max-w-content px-gutter md:px-container-margin">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr]">
            <Reveal direction="left" className="lg:order-2">
              <KineticText
                text="For students & young professionals"
                className="text-label-sm uppercase tracking-[0.2em] text-secondary"
              />
              <h2 className="mt-3 font-display text-[28px] font-bold leading-tight text-primary md:text-[34px]">
                Join as an SYP
              </h2>
              <p className="mt-4 text-body-md text-on-surface-variant">
                SYP is our term for mentee. Working in a hard-to-reach area, particularly in the
                Global South, with limited access to a mentor? Stuck on a project, or stuck in
                your career and not sure which direction to take? If any of that sounds familiar,
                this is who the programme is built for.
              </p>
              <ul className="mt-6 flex flex-col gap-3">
                {SYP_POINTS.map((point) => (
                  <li key={point} className="flex gap-3 text-label-md text-on-surface">
                    <Icon name="check_circle" size={18} className="mt-0.5 shrink-0 text-secondary" />
                    {point}
                  </li>
                ))}
              </ul>
              <div className="mt-8">
                <LinkButton href="/contact" size="lg" className="rounded-full px-7">
                  Apply as an SYP
                  <span aria-hidden>→</span>
                </LinkButton>
              </div>
            </Reveal>

            <Reveal direction="right" className="lg:order-1">
              <div className="overflow-hidden rounded-3xl bg-surface shadow-sm">
                <Image
                  src={PHOTOS.voiceCoordinator.src}
                  alt={PHOTOS.voiceCoordinator.alt}
                  width={PHOTOS.voiceCoordinator.width}
                  height={PHOTOS.voiceCoordinator.height}
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className={cn('aspect-[16/9] w-full object-cover', PHOTOS.voiceCoordinator.focal ?? 'object-top')}
                />
                <div className="p-7">
                  <h3 className="font-display text-body-lg font-bold text-primary">
                    Applications each year
                  </h3>
                  <p className="mt-2 text-label-md text-on-surface-variant">
                    966 SYPs applied in 2023; we could only offer 120 places. Because the
                    programme runs on a small-group model, be specific in your application —
                    clearly state what you need and how you believe mentorship will help you get
                    there, rather than a general description of where you&rsquo;ve volunteered.
                  </p>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Matching */}
      <section className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.2fr]">
          <CurtainReveal
            variant="scale-out-hor-left"
            className="rounded-tl-[3.5rem] rounded-br-[3.5rem] rounded-tr-2xl rounded-bl-2xl shadow-ambient-lg"
          >
            <Image
              src={PHOTOS.capabilityHealth.src}
              alt={PHOTOS.capabilityHealth.alt}
              width={PHOTOS.capabilityHealth.width}
              height={PHOTOS.capabilityHealth.height}
              sizes="(max-width: 1024px) 100vw, 40vw"
              className={cn(
                'aspect-[16/10] w-full object-cover',
                PHOTOS.capabilityHealth.focal ?? 'object-center',
              )}
            />
          </CurtainReveal>
          <Reveal direction="right">
            <KineticText text="How matching works" className="text-label-sm uppercase tracking-[0.2em] text-secondary" />
            <h2 className="mt-3 max-w-xl font-display text-[28px] font-bold leading-tight text-primary md:text-[34px]">
              One algorithm, five weighted factors
            </h2>
            <p className="mt-4 max-w-2xl text-body-md text-on-surface-variant">
              Every pairing runs through the same matching process, refined over years of cycles —
              the same approach this platform&rsquo;s own{' '}
              <Link href="/#platform" className="font-semibold text-primary hover:underline">
                matching engine
              </Link>{' '}
              makes explainable end to end.
            </p>
          </Reveal>
        </div>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {MATCH_FACTORS.map((factor, index) => (
            <Reveal key={factor.label} delay={index * 70}>
              <li className="lift group flex h-full flex-col items-start gap-3 rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 hover:border-primary/40 hover:shadow-ambient">
                <div className="flex w-full items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110">
                    <Icon name={factor.icon} size={18} />
                  </span>
                  <span className="text-label-sm font-bold text-secondary">{factor.weight}</span>
                </div>
                <p className="text-label-md text-on-surface">{factor.label}</p>
              </li>
            </Reveal>
          ))}
        </ul>
      </section>

      <section className="relative overflow-hidden bg-primary py-16 text-on-primary">
        <PhotoBand photo={PHOTOS.ctaTheatre} overlayClassName="bg-primary/45" />
        <AuroraGlow />
        <div className="relative mx-auto max-w-content px-gutter text-center md:px-container-margin">
          <Reveal>
            <h2 className="mx-auto max-w-lg font-display text-[28px] font-bold leading-tight md:text-[36px]">
              Applications open every year in late April
            </h2>
            <p className="mx-auto mt-4 max-w-md text-body-md opacity-85">
              The cycle itself runs May to September. Get in touch now and we&rsquo;ll let you
              know the moment the next one opens.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <LinkButton href="/contact" size="lg" variant="inverse" className="rounded-full px-7">
                Apply now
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
