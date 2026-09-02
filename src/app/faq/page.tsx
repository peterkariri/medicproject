import type { Metadata } from 'next';
import Link from 'next/link';
import { AnimateIn } from '@/components/marketing/AnimateIn';
import { AuroraGlow } from '@/components/marketing/AuroraGlow';
import { KineticText } from '@/components/marketing/KineticText';
import { PhotoBand } from '@/components/marketing/PhotoBand';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { LinkButton } from '@/components/ui/Button';
import { readAuth } from '@/lib/auth/session';
import { PHOTOS } from '@/lib/photos';
import { ROLE_HOME } from '@/lib/roles';

export const metadata: Metadata = {
  title: 'FAQ — Global Health Mentorships',
  description: 'Answers to common questions from students, young professionals and mentors.',
};

export const dynamic = 'force-dynamic';

const FAQS: { q: string; a: string }[] = [
  {
    q: 'What does GHMe stand for?',
    a: 'Global Health Mentorships — the name we go by throughout the programme.',
  },
  {
    q: 'What is an SYP?',
    a: 'Student and Young Professional — our term for a mentee. We use SYP throughout rather than "mentee" to describe who someone is, not just their role in the pairing.',
  },
  {
    q: 'When can I apply, as an SYP or a mentor?',
    a: 'Applications open at the end of April each year. Create an account now and you will be ready the moment the next window opens.',
  },
  {
    q: 'When does the programme start, and how long does it run?',
    a: 'The cycle starts in May and ends in September — five months. Many pairs stay in touch well beyond that on their own.',
  },
  {
    q: 'Where is GHMe based?',
    a: 'Registered as a nonprofit in Copenhagen, Denmark, but run entirely online — the volunteer team is spread across the countries the programme itself serves.',
  },
  {
    q: 'Do I qualify as a mentor?',
    a: 'Generally, if you have at least five years of global health work experience.',
  },
  {
    q: 'How are mentors and SYPs matched?',
    a: 'By professional interests, mentoring goals, skills, geography and time zone, language, and personality fit — the same weighted approach this platform makes visible on every match it produces.',
  },
  {
    q: 'How can I join the team?',
    a: 'The team opens applications when a role becomes available. Get in touch and we will let you know when vacancies open.',
  },
  {
    q: 'How is the programme evaluated?',
    a: "Each cycle is evaluated before, during and after, and what's learned feeds directly into the next cycle's design.",
  },
  {
    q: "I applied before and wasn't accepted — can I apply again?",
    a: 'Yes, always. Not being accepted usually just means you didn’t match a group that particular year, not anything about the application itself.',
  },
];

export default async function FaqPage() {
  const auth = await readAuth();

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader signedIn={Boolean(auth)} home={auth ? ROLE_HOME[auth.role] : '/login'} />

      <section className="relative overflow-hidden border-b border-outline-variant/30">
        <PhotoBand photo={PHOTOS.authWard} overlayClassName="bg-gradient-to-r from-surface/90 via-surface/45 to-transparent" priority />
        <div className="relative mx-auto max-w-content px-gutter py-16 md:px-container-margin md:py-20">
          <Reveal>
            <KineticText text="FAQ" className="text-label-sm uppercase tracking-[0.2em] text-secondary" />
            <h1 className="mt-4 max-w-2xl font-display text-[36px] font-bold leading-tight text-primary md:text-[48px]">
              Questions we hear most from SYPs and mentors
            </h1>
            <p className="mt-5 max-w-xl text-body-lg text-on-surface-variant">
              Something not covered here? Reach out and we&rsquo;ll answer directly.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <dl className="mx-auto flex max-w-3xl flex-col divide-y divide-outline-variant/25 rounded-3xl border border-outline-variant/30 bg-surface-container-lowest">
          {FAQS.map((item, index) => (
            <AnimateIn key={item.q} variant="roll-in-bottom" delay={Math.min(index, 6) * 40}>
              <div className="p-7 transition-colors duration-200 hover:bg-surface-container-high/40">
                <dt className="text-body-lg font-bold text-primary">{item.q}</dt>
                <dd className="mt-2 text-body-md leading-relaxed text-on-surface-variant">
                  {item.a}
                </dd>
              </div>
            </AnimateIn>
          ))}
        </dl>
      </section>

      <section className="relative overflow-hidden bg-primary py-16 text-on-primary">
        <PhotoBand photo={PHOTOS.capabilityWorkspace} overlayClassName="bg-primary/45" />
        <AuroraGlow />
        <div className="relative mx-auto max-w-content px-gutter text-center md:px-container-margin">
          <Reveal>
            <h2 className="mx-auto max-w-lg font-display text-[28px] font-bold leading-tight md:text-[36px]">
              Still have a question?
            </h2>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <LinkButton
                href="mailto:hello@ghmp.health"
                size="lg"
                variant="inverse"
                className="rounded-full px-7"
              >
                Contact us
                <span aria-hidden>→</span>
              </LinkButton>
              <Link
                href="/programs"
                className="inline-flex items-center gap-2 rounded-full border border-on-primary/40 px-7 py-3 text-label-md text-on-primary transition-colors hover:bg-on-primary/10"
              >
                See how to get involved
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
