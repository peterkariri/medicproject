import type { Metadata } from 'next';
import { ContactForm } from '@/components/marketing/ContactForm';
import { KineticText } from '@/components/marketing/KineticText';
import { PhotoBand } from '@/components/marketing/PhotoBand';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { Icon } from '@/components/ui/Icon';
import { readAuth } from '@/lib/auth/session';
import { PHOTOS } from '@/lib/photos';
import { ROLE_HOME } from '@/lib/roles';

export const metadata: Metadata = {
  title: 'Contact us — Global Health Mentorships',
  description: 'Get in touch with the Global Health Mentorships team.',
};

export const dynamic = 'force-dynamic';

const CHANNELS = [
  { icon: 'send' as const, label: 'Email', value: 'hello@ghmp.health', href: 'mailto:hello@ghmp.health' },
  { icon: 'public' as const, label: 'Based in', value: 'Copenhagen, Denmark — run online, worldwide' },
  { icon: 'group' as const, label: 'Team', value: 'A volunteer team across every timezone we serve' },
];

export default async function ContactPage() {
  const auth = await readAuth();

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader signedIn={Boolean(auth)} home={auth ? ROLE_HOME[auth.role] : '/login'} />

      <section className="relative overflow-hidden border-b border-outline-variant/30">
        <PhotoBand photo={PHOTOS.authStudent} overlayClassName="bg-gradient-to-r from-surface/90 via-surface/45 to-transparent" priority />
        <div className="relative mx-auto max-w-content px-gutter py-16 md:px-container-margin md:py-20">
          <Reveal>
            <KineticText text="Contact us" className="text-label-sm uppercase tracking-[0.2em] text-secondary" />
            <h1 className="mt-4 max-w-2xl font-display text-[36px] font-bold leading-tight text-primary md:text-[48px]">
              Question, idea, or want to partner with us?
            </h1>
            <p className="mt-5 max-w-xl text-body-lg text-on-surface-variant">
              Whether you&rsquo;re a prospective mentor, an SYP with a question about applying, or an
              organisation interested in partnering — write to us directly.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.3fr]">
          <Reveal direction="left">
            <ul className="flex flex-col gap-5">
              {CHANNELS.map((channel) => (
                <li
                  key={channel.label}
                  className="flex items-start gap-4 rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon name={channel.icon} size={20} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-label-sm uppercase tracking-wider text-on-surface-variant">
                      {channel.label}
                    </p>
                    {channel.href ? (
                      <a
                        href={channel.href}
                        className="text-body-md font-semibold text-primary hover:underline"
                      >
                        {channel.value}
                      </a>
                    ) : (
                      <p className="text-body-md font-semibold text-primary">{channel.value}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal direction="right">
            <ContactForm />
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
