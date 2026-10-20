import type { Metadata } from 'next';
import { AuroraGlow } from '@/components/marketing/AuroraGlow';
import { PhotoBand } from '@/components/marketing/PhotoBand';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { TeamMemberCard, type TeamMember } from '@/components/marketing/TeamMemberCard';
import { LinkButton } from '@/components/ui/Button';
import { readAuth } from '@/lib/auth/session';
import { PHOTOS } from '@/lib/photos';
import { ROLE_HOME } from '@/lib/roles';
import { SITE } from '@/lib/site';
import { GROUPS } from '@/content/team';

export const metadata: Metadata = {
  title: 'Our team',
  description: 'The volunteer team running Global Health Mentorships, based across the world.',
};

export const dynamic = 'force-dynamic';

export default async function TeamPage() {
  const auth = await readAuth();

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader signedIn={Boolean(auth)} home={auth ? ROLE_HOME[auth.role] : '/login'} />

      <section className="relative overflow-hidden border-b border-outline-variant/30">
        <PhotoBand photo={PHOTOS.consoleProgrammes} overlayClassName="bg-gradient-to-r from-surface/90 via-surface/45 to-transparent" priority />
        <div className="relative mx-auto max-w-content px-gutter py-16 md:px-container-margin md:py-20">
          <Reveal>
            <h1 className="max-w-2xl font-display text-[36px] font-bold leading-tight text-primary md:text-[48px]">
              A volunteer team spread across the world
            </h1>
            <p className="mt-5 max-w-xl text-body-lg text-on-surface-variant">
              Nobody on this team is paid to be here. Directors, facilitators, evaluators and
              writers run the programme alongside their own careers in global health — the same
              kind of experience the mentors they recruit bring to it.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-content px-gutter py-16 md:px-container-margin">
        <div className="flex flex-col gap-14">
          {GROUPS.map((group, groupIndex) => (
            <div key={group.title}>
              <Reveal delay={groupIndex * 60}>
                <h2 className="font-display text-[22px] font-bold text-primary">{group.title}</h2>
              </Reveal>
              {group.members.length > 0 ? (
                <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {group.members.map((member, index) => (
                    <Reveal key={member.name} delay={groupIndex * 60 + index * 60} className="h-full">
                      <TeamMemberCard member={member} index={index} />
                    </Reveal>
                  ))}
                </ul>
              ) : (
                /* A group between line-ups. Rendered as a deliberate placeholder
                   rather than an empty grid, so the heading does not read as a
                   rendering fault. */
                <Reveal delay={groupIndex * 60 + 60}>
                  <p className="mt-6 rounded-3xl border border-dashed border-outline-variant/50 px-7 py-10 text-center text-body-md text-on-surface-variant">
                    {group.note ?? 'Content coming soon.'}
                  </p>
                </Reveal>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="relative overflow-hidden bg-primary py-16 text-on-primary">
        <PhotoBand photo={PHOTOS.authClinic} overlayClassName="bg-primary/45" />
        <AuroraGlow />
        <div className="relative mx-auto max-w-content px-gutter text-center md:px-container-margin">
          <Reveal>
            <h2 className="mx-auto max-w-lg font-display text-[28px] font-bold leading-tight md:text-[36px]">
              Want to join this international team?
            </h2>
            <p className="mx-auto mt-4 max-w-md text-body-md opacity-85">
              We open applications for team vacancies whenever a role on the team opens up.
            </p>
            <div className="mt-8">
              <LinkButton
                href={`mailto:${SITE.contactEmail}`}
                size="lg"
                variant="inverse"
                className="rounded-full px-7"
              >
                Get in touch
              </LinkButton>
            </div>
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
