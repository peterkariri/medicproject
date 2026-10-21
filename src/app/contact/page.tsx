import type { Metadata } from 'next';
import { ContactForm } from '@/components/marketing/ContactForm';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { Icon } from '@/components/ui/Icon';
import { PHOTOS } from '@/lib/photos';
import { SITE } from '@/lib/site';
import { PageHero } from '@/components/marketing/PageHero';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'Contact us',
  description:
    'Contact the Global Health Mentorships team about applying as a mentor or SYP, partnering with the programme, or anything else.',
  path: '/contact',
});

/** Static and CDN-cached; hourly so the header's cohort stage can't lag further. */
export const revalidate = 3600;

const CHANNELS = [
  { icon: 'send' as const, label: 'Email', value: SITE.contactEmail, href: `mailto:${SITE.contactEmail}` },
  { icon: 'public' as const, label: 'Based in', value: 'Copenhagen, Denmark — run online, worldwide' },
  { icon: 'group' as const, label: 'Team', value: 'A volunteer team across every timezone we serve' },
];

export default async function ContactPage() {

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />

      <PageHero
        title="Question, idea, or want to partner with us?"
        intro={<>Whether you&rsquo;re a prospective mentor, an SYP with a question about applying, or an organisation interested in partnering — write to us directly.</>}
        photo={PHOTOS.authStudent}
      />

      <section className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.3fr]">
          <Reveal>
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
                    <p className="text-label-sm text-on-surface-variant">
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

          <Reveal>
            <ContactForm />
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
