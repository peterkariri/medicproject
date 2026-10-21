import type { Metadata } from 'next';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { TeamMemberCard, type TeamMember } from '@/components/marketing/TeamMemberCard';
import { LinkButton } from '@/components/ui/Button';
import { SITE } from '@/lib/site';
import { GROUPS } from '@/content/team';
import { PageHero } from '@/components/marketing/PageHero';
import { TeamFaces } from '@/components/marketing/TeamFaces';
import { Arcs } from '@/components/marketing/Arcs';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'Our team',
  description:
    'Meet the volunteers who run Global Health Mentorships: the directors and programme facilitators, based across the countries the programme serves.',
  path: '/team',
});

/** Static and CDN-cached; hourly so the header's cohort stage can't lag further. */
export const revalidate = 3600;

export default async function TeamPage() {

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />

      <PageHero
        title="A volunteer team spread across the world"
        intro={<>Nobody on this team is paid to be here. Directors, facilitators, evaluators and writers run the programme alongside their own careers in global health — the same kind of experience the mentors they recruit bring to it.</>}
        aside={<TeamFaces members={GROUPS.flatMap((g) => g.members)} />}
      />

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

      <section className="relative overflow-hidden bg-primary py-16 text-on-primary md:py-20">
        <Arcs />
        <div className="relative mx-auto max-w-content px-gutter md:px-container-margin">
          <Reveal>
            <h2 className="max-w-lg font-display text-[28px] font-bold leading-tight md:text-[36px]">
              Want to join this international team?
            </h2>
            <p className="mt-4 max-w-md text-body-md opacity-85">
              We open applications for team vacancies whenever a role on the team opens up.
            </p>
            <div className="mt-8">
              <LinkButton
                href={`mailto:${SITE.contactEmail}`}
                size="md"
                variant="inverse"
                className="w-full whitespace-nowrap rounded-full py-3 sm:w-auto sm:px-7"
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
