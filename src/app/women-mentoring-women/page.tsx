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
  title: 'Women Mentoring Women — Global Health Mentorships',
  description:
    'A dedicated track pairing female students and young professionals with senior women in global health.',
};

export const dynamic = 'force-dynamic';

export default async function WomenMentoringWomenPage() {
  const auth = await readAuth();

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader signedIn={Boolean(auth)} home={auth ? ROLE_HOME[auth.role] : '/login'} />

      <section className="relative overflow-hidden border-b border-outline-variant/30">
        <PhotoBand photo={PHOTOS.capabilityHealth} overlayClassName="bg-gradient-to-r from-surface/90 via-surface/45 to-transparent" priority />
        <div className="relative mx-auto max-w-content px-gutter py-16 md:px-container-margin md:py-20">
          <Reveal>
            <KineticText
              text="Women Mentoring Women"
              className="text-label-sm uppercase tracking-[0.2em] text-secondary"
            />
            <h1 className="mt-4 max-w-2xl font-display text-[36px] font-bold leading-tight text-primary md:text-[48px]">
              Women supporting women, on purpose
            </h1>
            <p className="mt-5 max-w-xl text-body-lg text-on-surface-variant">
              A dedicated track, run alongside the general programme, that matches female
              students and young professionals with senior women leading in global health —
              building a pipeline where today&rsquo;s mentee becomes tomorrow&rsquo;s mentor.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <div className="grid items-center gap-10 md:grid-cols-2">
          <CurtainReveal
            variant="slide-out-blurred-top"
            className="rounded-[3rem_1rem_3rem_1rem] shadow-ambient-lg"
          >
            <Image
              src={PHOTOS.consoleClinicians.src}
              alt={PHOTOS.consoleClinicians.alt}
              width={PHOTOS.consoleClinicians.width}
              height={PHOTOS.consoleClinicians.height}
              sizes="(max-width: 768px) 100vw, 45vw"
              className={cn(
                'aspect-[4/3] w-full object-cover',
                PHOTOS.consoleClinicians.focal ?? 'object-center',
              )}
            />
          </CurtainReveal>
          <Reveal direction="right">
            <div className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icon name="insights" size={22} />
            </div>
            <h2 className="font-display text-[24px] font-bold text-primary">Why a separate track</h2>
            <p className="mt-3 text-body-md leading-relaxed text-on-surface-variant">
              Women in global health careers consistently report a harder time finding mentors,
              sponsors and the informal networks that tend to open senior roles — not for lack of
              ambition, but because those networks have historically run through channels more
              available to their male peers. A general mentoring pool doesn&rsquo;t fix that on
              its own; a track built specifically to counter it can.
            </p>
          </Reveal>
        </div>

        <div className="mt-16 grid items-center gap-10 md:grid-cols-2">
          <Reveal direction="left" className="md:order-2">
            <Image
              src={PHOTOS.capabilityMatching.src}
              alt={PHOTOS.capabilityMatching.alt}
              width={PHOTOS.capabilityMatching.width}
              height={PHOTOS.capabilityMatching.height}
              sizes="(max-width: 768px) 100vw, 45vw"
              className={cn(
                'aspect-[4/3] w-full object-cover shadow-ambient-lg',
                'rounded-[1rem_3rem_1rem_3rem]',
                PHOTOS.capabilityMatching.focal ?? 'object-center',
              )}
            />
          </Reveal>
          <Reveal direction="right" className="md:order-1">
            <div className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
              <Icon name="diversity_3" size={22} />
            </div>
            <h2 className="font-display text-[24px] font-bold text-primary">How the campaign works</h2>
            <p className="mt-3 text-body-md leading-relaxed text-on-surface-variant">
              Female SYPs are matched with senior women in global health using the same matching
              approach as the general programme, over the same five-month cycle. The shared
              monthly modules are adapted to focus on the specific obstacles women more often
              face when building a career in the field.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="border-y border-outline-variant/30 bg-surface-container-low py-16">
        <div className="mx-auto max-w-content px-gutter md:px-container-margin">
          <Reveal>
            <KineticText
              text="Campaign partners"
              className="text-label-sm uppercase tracking-[0.2em] text-secondary"
            />
            <h2 className="mt-3 font-display text-[24px] font-bold text-primary">
              Run with Women in Global Health
            </h2>
          </Reveal>
          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            {['Women in Global Health — Finland Chapter', 'Women in Global Health — India Chapter'].map(
              (partner, index) => (
                <Reveal key={partner} delay={index * 80}>
                  <div className="lift group flex items-center gap-4 rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-6 hover:border-primary/40 hover:shadow-ambient">
                    <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110">
                      <Icon name="handshake" size={20} />
                    </span>
                    <div>
                      <p className="text-label-lg font-bold text-primary">{partner}</p>
                      <p className="text-label-sm text-on-surface-variant">
                        Technical and advising partner since 2021
                      </p>
                    </div>
                  </div>
                </Reveal>
              ),
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <Reveal>
          <figure className="mx-auto max-w-3xl rounded-3xl border border-outline-variant/30 bg-surface-container-lowest p-8 md:p-10">
            <Icon name="diversity_3" size={28} className="text-primary/40" />
            <blockquote className="mt-4 font-display text-[20px] font-medium leading-relaxed text-primary md:text-[24px]">
              &ldquo;Experienced mentors are essential in empowering young female professionals by
              offering guidance and support, providing emerging leaders with valuable role models,
              and granting access to professional growth networks. The WMW program&rsquo;s support
              of female future leaders in Global Health aligns with WGH&rsquo;s aim for
              gender-transformative leadership to achieve equal representation of women in
              leadership and decision-making roles.&rdquo;
            </blockquote>
            <figcaption className="mt-5 text-label-md text-on-surface-variant">
              Ann Bacon
              <span aria-hidden className="mx-2 text-outline">·</span>
              Women in Global Health, Finland
            </figcaption>
          </figure>
        </Reveal>
      </section>

      <section className="relative overflow-hidden bg-primary py-16 text-on-primary">
        <PhotoBand photo={PHOTOS.communityCare} overlayClassName="bg-primary/45" />
        <AuroraGlow />
        <div className="relative mx-auto max-w-content px-gutter text-center md:px-container-margin">
          <Reveal>
            <h2 className="mx-auto max-w-lg font-display text-[28px] font-bold leading-tight md:text-[36px]">
              Apply to the next Women Mentoring Women cohort
            </h2>
            <p className="mx-auto mt-4 max-w-md text-body-md opacity-85">
              Get in touch and note your interest in the Women Mentoring Women track when the
              next application window opens.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <LinkButton href="/contact" size="lg" variant="inverse" className="rounded-full px-7">
                Apply now
                <span aria-hidden>→</span>
              </LinkButton>
              <Link
                href="/programs"
                className="inline-flex items-center gap-2 rounded-full border border-on-primary/40 px-7 py-3 text-label-md text-on-primary transition-colors hover:bg-on-primary/10"
              >
                See all programmes
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
