import type { Metadata } from 'next';
import { loadSiteSettings } from '@/lib/site-settings';
import Image from 'next/image';
import Link from 'next/link';
import { PhotoReveal } from '@/components/marketing/PhotoReveal';
import { KineticText } from '@/components/marketing/KineticText';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { LinkButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';
import { PHOTOS } from '@/lib/photos';
import { MENTOR_POINTS, MENTOR_REQUIREMENTS, SYP_POINTS, MODULES, MATCH_FACTORS } from '@/content/programs';
import { PageHero } from '@/components/marketing/PageHero';
import { Arcs } from '@/components/marketing/Arcs';
import { pageMeta } from '@/lib/seo';
import { ApplyForms, MeetingDates } from '@/components/marketing/ApplyForms';
import { COHORT, longDate } from '@/lib/site';

export const metadata: Metadata = pageMeta({
  title: 'Get involved',
  description:
    'Apply as a mentor or as a student or young professional (SYP): a five-month online mentorship cycle with monthly modules and cross-border matching.',
  path: '/programs',
});

/** Static and CDN-cached; hourly so the header's cohort stage can't lag further. */
export const revalidate = 3600;

// The real weighted factors the matching engine scores — see MATCH_WEIGHTS
// in src/lib/matching.ts. Kept in sync with the algorithm on purpose: this
// page used to list factors (skills/qualifications, personality fit) the
// engine never actually reads.

export default async function ProgramsPage() {
  await loadSiteSettings();

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />

      <PageHero
        title="Two ways in: mentor, or SYP"
        intro={<>Every cohort runs the same five-month cycle for both sides of the pairing — structured groups, monthly modules, and a facilitation team supporting the relationship throughout, not just at the introduction.</>}
        photo={PHOTOS.worldHealthOfficer}
      />

      {/* The five modules */}
      <section className="border-b border-outline-variant/30 bg-surface-container-low py-14">
        <div className="mx-auto max-w-content px-gutter md:px-container-margin">
          <Reveal>
            <h2 className="font-display text-[24px] font-bold leading-tight text-primary md:text-[28px]">
              One cycle, five months
            </h2>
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
          <Reveal>
            <KineticText text="For mentors" className="text-label-sm text-secondary" />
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
              <LinkButton href="/contact#apply" size="lg" className="rounded-full px-7">
                Apply as a mentor
              </LinkButton>
            </div>
          </Reveal>

          <Reveal>
            <div className="overflow-hidden rounded-3xl border border-outline-variant/30 bg-surface-container-lowest">
              <Image
                src={PHOTOS.worldSeniorDoctor.src}
                alt={PHOTOS.worldSeniorDoctor.alt}
                width={PHOTOS.worldSeniorDoctor.width}
                height={PHOTOS.worldSeniorDoctor.height}
                sizes="(max-width: 1024px) 100vw, 40vw"
                className={cn('aspect-[16/9] w-full object-cover', PHOTOS.worldSeniorDoctor.focal ?? 'object-center')}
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
            <Reveal className="lg:order-2">
              <KineticText
                text="For students & young professionals"
                className="text-label-sm text-secondary"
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
                <LinkButton href="/contact#apply" size="lg" className="rounded-full px-7">
                  Apply as an SYP
                </LinkButton>
              </div>
            </Reveal>

            <Reveal className="lg:order-1">
              <div className="overflow-hidden rounded-3xl bg-surface shadow-sm">
                <Image
                  src={PHOTOS.worldDoctorXray.src}
                  alt={PHOTOS.worldDoctorXray.alt}
                  width={PHOTOS.worldDoctorXray.width}
                  height={PHOTOS.worldDoctorXray.height}
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className={cn('aspect-[16/9] w-full object-cover', PHOTOS.worldDoctorXray.focal ?? 'object-top')}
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
          <PhotoReveal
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
          </PhotoReveal>
          <Reveal>
            <KineticText text="How matching works" className="text-label-sm text-secondary" />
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

      {/* The cohort year's meetings, from COHORT */}
      <section id="dates" className="mx-auto max-w-content scroll-mt-24 px-gutter py-16 md:px-container-margin">
        <Reveal>
          <KineticText text="Key dates" className="text-label-sm text-secondary" />
          <h2 className="mt-3 max-w-xl font-display text-[28px] font-bold leading-tight text-primary md:text-[34px]">
            The {COHORT.label} cohort: {longDate(COHORT.starts)} to {longDate(COHORT.ends)}
          </h2>
          <MeetingDates className="mt-6" />
        </Reveal>
      </section>

      <section className="relative overflow-hidden bg-primary py-16 text-on-primary md:py-20">
        <Arcs />
        <div className="relative mx-auto max-w-content px-gutter md:px-container-margin">
          <Reveal>
            <h2 className="max-w-lg font-display text-[28px] font-bold leading-tight md:text-[36px]">
              Apply for the {COHORT.label} cohort
            </h2>
            <p className="mt-4 max-w-xl text-body-md opacity-85">
              Choose your programme and role. Questions first? Read the{' '}
              <Link href="/faq" className="font-semibold underline">
                FAQ
              </Link>{' '}
              or{' '}
              <Link href="/contact" className="font-semibold underline">
                write to us
              </Link>
              .
            </p>
            <ApplyForms tone="dark" className="mt-8" />
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
