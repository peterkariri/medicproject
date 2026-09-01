import type { Metadata } from 'next';
import Image from 'next/image';
import { AuroraGlow } from '@/components/marketing/AuroraGlow';
import { PhotoBand } from '@/components/marketing/PhotoBand';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { Avatar } from '@/components/ui/Avatar';
import { LinkButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { readAuth } from '@/lib/auth/session';
import { PHOTOS } from '@/lib/photos';
import { ROLE_HOME } from '@/lib/roles';

export const metadata: Metadata = {
  title: 'Our team — Global Health Mentorships',
  description: 'The volunteer team running Global Health Mentorships, based across the world.',
};

export const dynamic = 'force-dynamic';

interface Member {
  name: string;
  role: string;
  country: string;
  linkedin?: string;
  photo?: string;
}

const GROUPS: { title: string; members: Member[] }[] = [
  {
    title: 'Directors',
    members: [
      { name: 'Janet Michel', role: 'Director', country: 'Switzerland', linkedin: 'https://www.linkedin.com/in/janet-michel-28531892/' },
      { name: 'Margaret Zou', role: 'Co-Director', country: 'Canada', linkedin: 'https://www.linkedin.com/in/margaretzou/' },
    ],
  },
  {
    title: 'Programme facilitation',
    members: [
      { name: 'Kevin Antunes Lopes', role: 'Lead Program Facilitator', country: 'Switzerland', linkedin: 'https://www.linkedin.com/in/kevin-antunes-lopes/' },
      { name: 'Mackenna Schwarz', role: 'Program Facilitator', country: 'Denmark', linkedin: 'https://www.linkedin.com/in/mackenna-schwarz-7a2714137/' },
      { name: 'Sher Khan', role: 'Program Facilitator', country: 'Canada', linkedin: 'https://www.linkedin.com/in/sher-khan-19182114a/' },
      { name: 'Kathleen Mae Nebre', role: 'Women Mentoring Women Campaign Lead', country: 'Canada', linkedin: 'https://www.linkedin.com/in/kathleen-mae-nebre-a461a218a/' },
      { name: 'Francis C. Oraeki', role: 'Team Lead, General Programme Facilitator', country: 'Nigeria', photo: '/images/photos/francis-oraeki.jpg' },
      { name: 'Yogesh Bhamare', role: 'Program Facilitator', country: 'India', photo: '/images/photos/yogesh-bhamare.jpg' },
    ],
  },
  {
    title: 'Programme evaluation',
    members: [
      { name: 'Pamela R. Chacón Uscamaita', role: 'Program Evaluator', country: 'United States', linkedin: 'https://www.linkedin.com/in/pamela-chacon-uscamaita/' },
      { name: 'Priyanka Gudsoorkar', role: 'Program Evaluator', country: 'United States', linkedin: 'https://www.linkedin.com/in/priyankagudsoorkar/' },
      { name: 'Esther González Hernando', role: 'Program Evaluator', country: 'United Kingdom', linkedin: 'https://www.linkedin.com/in/esther-gonz%C3%A1lez-hernando-77aa2015b/' },
      { name: 'Ruth Wilkie', role: 'Program Evaluator', country: 'United Kingdom' },
    ],
  },
  {
    title: 'Research & content',
    members: [
      { name: 'Tolu Bakare', role: 'Researcher', country: 'Nigeria', linkedin: 'https://www.linkedin.com/in/tolu-bakare/' },
      { name: 'Amal Abdulrahman', role: 'Lead Content Writer', country: '' },
    ],
  },
];

export default async function TeamPage() {
  const auth = await readAuth();

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader signedIn={Boolean(auth)} home={auth ? ROLE_HOME[auth.role] : '/login'} />

      <section className="relative overflow-hidden border-b border-outline-variant/30">
        <PhotoBand photo={PHOTOS.consoleProgrammes} overlayClassName="bg-gradient-to-r from-surface/90 via-surface/45 to-transparent" priority />
        <div className="relative mx-auto max-w-content px-gutter py-16 md:px-container-margin md:py-20">
          <Reveal>
            <p className="text-label-sm uppercase tracking-[0.2em] text-secondary">Our team</p>
            <h1 className="mt-4 max-w-2xl font-display text-[36px] font-bold leading-tight text-primary md:text-[48px]">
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
              <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {group.members.map((member, index) => (
                  <Reveal key={member.name} delay={groupIndex * 60 + index * 60} className="h-full">
                    <li className="lift group flex h-full flex-col items-center rounded-3xl border border-outline-variant/30 bg-surface-container-lowest p-7 text-center hover:border-primary/40 hover:shadow-ambient">
                      {member.photo ? (
                        <Image
                          src={member.photo}
                          alt={member.name}
                          width={160}
                          height={160}
                          className="h-20 w-20 rounded-full object-cover ring-2 ring-surface transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <Avatar
                          name={member.name}
                          id={member.name}
                          size="2xl"
                          className="transition-transform duration-300 group-hover:scale-105"
                        />
                      )}
                      <p className="mt-4 text-label-lg font-bold text-primary">{member.name}</p>
                      <p className="mt-1 text-label-sm text-on-surface-variant">{member.role}</p>
                      {member.country && (
                        <p className="mt-0.5 text-label-sm text-outline">{member.country}</p>
                      )}
                      {member.linkedin ? (
                        <a
                          href={member.linkedin}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-outline-variant px-4 py-1.5 text-label-sm font-semibold text-primary transition-colors hover:bg-primary hover:text-on-primary"
                        >
                          View profile
                          <Icon name="open_in_new" size={14} />
                        </a>
                      ) : (
                        <div className="mt-5 h-[34px]" aria-hidden />
                      )}
                    </li>
                  </Reveal>
                ))}
              </ul>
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
                href="mailto:hello@ghmp.health"
                size="lg"
                variant="inverse"
                className="rounded-full px-7"
              >
                Get in touch
                <span aria-hidden>→</span>
              </LinkButton>
            </div>
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
