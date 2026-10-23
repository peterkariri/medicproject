import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { KineticText } from '@/components/marketing/KineticText';
import { PhotoReveal } from '@/components/marketing/PhotoReveal';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { LinkButton } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { coverWidth, PHOTOS } from '@/lib/photos';
import { VALUES, TIMELINE } from '@/content/about';
import { PageHero } from '@/components/marketing/PageHero';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'About us',
  description:
    'How Global Health Mentorships began in 2015, what its five-month online programme involves, and the volunteer-run nonprofit in Copenhagen behind it.',
  path: '/about',
});

/** Static and CDN-cached; hourly so the header's cohort stage can't lag further. */
export const revalidate = 3600;

export default async function AboutPage() {

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />

      <PageHero
        title="Mentoring made structured, not left to chance"
        intro={<>Global Health Mentorships pairs students and young professionals with experienced global health practitioners for a facilitated, five-month mentoring relationship — built so that a good mentor is something you can apply for, not something you have to already know the right people to find.</>}
        photo={PHOTOS.worldClinicTindouf}
      >
        <div className="mt-10 inline-flex">
          <div className="flex items-center gap-4 rounded-2xl border border-outline-variant/30 bg-surface-container-lowest px-6 py-4">
          <p className="font-display text-[36px] font-bold leading-none text-primary">11</p>
          <p className="max-w-[9rem] text-label-sm text-on-surface-variant">
          years coordinating global health mentorships, since 2015
          </p>
          </div>
        </div>
      </PageHero>

      <section className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <div className="grid items-center gap-10 md:grid-cols-2">
          <Reveal>
            <h2 className="max-w-lg font-display text-[28px] font-bold leading-tight text-primary md:text-[36px]">
              An online mentorship programme, run as a structured five-month cycle
            </h2>
            <p className="mt-4 max-w-lg text-body-md text-on-surface-variant">
              Students and young professionals (SYPs) are matched with mentors who have at least
              five years of global health experience, in small groups of two to four. Each group
              works through a shared set of monthly modules, with the pairing itself run and
              supported by a team of programme facilitators throughout.
            </p>
          </Reveal>
          <Reveal>
            <div className="relative">
              <div
                aria-hidden
                className="absolute -right-6 -top-8 -z-10 h-40 w-40 rounded-full bg-secondary/20 blur-3xl"
              />
              <Image
                src={PHOTOS.worldDoctorWeinstadt.src}
                alt={PHOTOS.worldDoctorWeinstadt.alt}
                width={PHOTOS.worldDoctorWeinstadt.width}
                height={PHOTOS.worldDoctorWeinstadt.height}
                sizes={`(max-width: 768px) ${Math.round(100 * coverWidth(PHOTOS.worldDoctorWeinstadt, 4 / 5))}vw, ${Math.round(46 * coverWidth(PHOTOS.worldDoctorWeinstadt, 4 / 5))}vw`}
                className={cn(
                  'aspect-[4/5] w-full object-cover shadow-ambient-lg',
                  'rounded-tl-[4rem] rounded-tr-lg rounded-br-[4rem] rounded-bl-lg',
                  PHOTOS.worldDoctorWeinstadt.focal ?? 'object-center',
                )}
              />
            </div>
          </Reveal>
        </div>

        <div className="mt-14 grid gap-x-8 gap-y-10 sm:grid-cols-3">
          {VALUES.map((value, index) => (
            <Reveal key={value.title} delay={index * 90} className="h-full">
              <div className="flex h-full flex-col border-t-2 border-primary/25 pt-6">
                <h3 className="font-display text-[20px] font-bold text-primary">{value.title}</h3>
                <p className="mt-3 text-label-md leading-relaxed text-on-surface-variant">
                  {value.body}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="border-y border-outline-variant/30 bg-surface-container-low py-16">
        <div className="mx-auto max-w-content px-gutter md:px-container-margin">
          <div className="grid gap-12 lg:grid-cols-[1fr_22rem]">
            <div>
              <Reveal>
                <KineticText text="Since 2015" className="text-label-sm text-secondary" />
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

              <Reveal delay={TIMELINE.length * 80}>
                <p className="mt-10 max-w-2xl text-label-sm text-on-surface-variant">
                  Our history, program design and matching approach are documented in{' '}
                  <em>&ldquo;The Internationalization of Digital Mentorship: The GHMe Story&rdquo;</em>,
                  a peer-reviewed chapter in{' '}
                  <a
                    href="https://doi.org/10.52305/LPDO4307"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-primary hover:underline"
                  >
                    Global Education Collaborations
                  </a>{' '}
                  (Nova Science Publishers, 2026).
                </p>
              </Reveal>
            </div>

            <Reveal className="hidden lg:block">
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

      {/* The mission leads, as the section's statement; vision and philosophy
          follow as two ruled columns. Three identical icon cards made the
          organisation's reason for existing look like a feature list. */}
      <section className="mx-auto max-w-content px-gutter py-20 md:px-container-margin">
        <Reveal>
          <h2 className="text-label-lg font-bold text-secondary">Our mission</h2>
          <p className="mt-4 max-w-4xl font-display text-[26px] font-semibold leading-[1.25] tracking-[-0.01em] text-primary md:text-[34px]">
            To equip the global health workforce of today and tomorrow with the knowledge and skills they need to address the global health issues they face in their work, through mutually beneficial SYP–mentor relationships and collaborative partnerships.
          </p>
        </Reveal>
        <div className="mt-14 grid gap-10 md:grid-cols-2 md:gap-16">
          <Reveal>
            <div className="border-t border-outline-variant/50 pt-6">
              <h3 className="font-display text-[20px] font-bold text-primary">Our vision</h3>
              <p className="mt-3 max-w-[60ch] text-body-md leading-relaxed text-on-surface-variant">
                To become the leading platform ensuring the global health workforce of today and tomorrow has access to equitable mentorship and education — harnessing the power of digital technology, research and partnerships.
              </p>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <div className="border-t border-outline-variant/50 pt-6">
              <h3 className="font-display text-[20px] font-bold text-primary">Our philosophy</h3>
              <p className="mt-3 max-w-[60ch] text-body-md leading-relaxed text-on-surface-variant">
                Online mentorship increases access to — and engagement between — students and young professionals who otherwise wouldn&rsquo;t have a mentor, giving them an edge to advance their careers and build the connections to tackle the challenges they face themselves. Against a backdrop of workforce brain drain, we believe a digital global health education platform, spanning nursing, midwifery, medicine and allied professions, is a tool that can help produce more nurses, midwives and doctors worldwide.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* The sentence "run entirely online" next to the proof of it: a real
          cohort call, in place of a stock photo of a clinic. */}
      <section className="relative overflow-hidden bg-primary py-16 text-on-primary md:py-20">
        <div className="relative mx-auto grid max-w-content items-center gap-10 px-gutter md:px-container-margin lg:grid-cols-[1fr_minmax(0,560px)] lg:gap-16">
          <Reveal>
            <h2 className="max-w-xl font-display text-[28px] font-bold leading-tight md:text-[36px]">
              Registered nonprofit, run by volunteers worldwide
            </h2>
            <p className="mt-4 max-w-lg text-body-md opacity-85">
              Global Health Mentorships is registered as a nonprofit in Copenhagen, Denmark. The
              programme itself is run entirely online, by a volunteer team based across the
              countries it serves —{' '}
              <Link href="/team" className="underline underline-offset-2 hover:opacity-90">
                meet the team
              </Link>
              .
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton href="/programs" size="lg" variant="inverse" className="rounded-full px-7">
                See how to get involved
              </LinkButton>
              <Link
                href="/faq"
                className="inline-flex items-center gap-2 rounded-full border border-on-primary/40 px-7 py-3 text-label-md text-on-primary transition-colors hover:bg-on-primary/10"
              >
                Read the FAQ
              </Link>
            </div>
          </Reveal>

          {/* Capped at 560px at every width: the screenshot is 775px wide,
              and stretched any further its name labels go soft. */}
          <figure className="w-full max-w-[560px]">
            <PhotoReveal drift={false} className="rounded-2xl shadow-ambient-lg ring-1 ring-on-primary/20">
              <Image
                src={PHOTOS.cohortCall.src}
                alt={PHOTOS.cohortCall.alt}
                width={PHOTOS.cohortCall.width}
                height={PHOTOS.cohortCall.height}
                sizes="(max-width: 600px) 100vw, 560px"
                className="h-auto w-full"
              />
            </PhotoReveal>
            <figcaption className="mt-3 text-label-md opacity-75">
              A GHMe cohort call: team members, mentors and SYPs together online.
            </figcaption>
          </figure>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
