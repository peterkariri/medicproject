import type { Metadata } from 'next';
import Link from 'next/link';
import { AuroraGlow } from '@/components/marketing/AuroraGlow';
import { PhotoBand } from '@/components/marketing/PhotoBand';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { LinkButton } from '@/components/ui/Button';
import { readAuth } from '@/lib/auth/session';
import { PHOTOS } from '@/lib/photos';
import { ROLE_HOME } from '@/lib/roles';
import { SITE } from '@/lib/site';
import { FAQS } from '@/content/faq';

export const metadata: Metadata = {
  title: 'FAQ',
  description: 'Answers to common questions from students, young professionals and mentors.',
};

export const dynamic = 'force-dynamic';

export default async function FaqPage() {
  const auth = await readAuth();

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader signedIn={Boolean(auth)} home={auth ? ROLE_HOME[auth.role] : '/login'} />

      <section className="relative overflow-hidden border-b border-outline-variant/30">
        <PhotoBand photo={PHOTOS.authWard} overlayClassName="bg-gradient-to-r from-surface/90 via-surface/45 to-transparent" priority />
        <div className="relative mx-auto max-w-content px-gutter py-16 md:px-container-margin md:py-20">
          <Reveal>
            <h1 className="max-w-2xl font-display text-[36px] font-bold leading-tight text-primary md:text-[48px]">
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
            <Reveal key={item.q} delay={Math.min(index, 6) * 40}>
              <div className="p-7 transition-colors duration-200 hover:bg-surface-container-high/40">
                <dt className="text-body-lg font-bold text-primary">{item.q}</dt>
                <dd className="mt-2 text-body-md leading-relaxed text-on-surface-variant">
                  {item.a}
                </dd>
              </div>
            </Reveal>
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
                href={`mailto:${SITE.contactEmail}`}
                size="lg"
                variant="inverse"
                className="rounded-full px-7"
              >
                Contact us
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
