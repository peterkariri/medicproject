import type { Metadata } from 'next';
import { AuroraGlow } from '@/components/marketing/AuroraGlow';
import { KineticText } from '@/components/marketing/KineticText';
import { PhotoBand } from '@/components/marketing/PhotoBand';
import { Reveal } from '@/components/marketing/Reveal';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { TeamMemberCard, type TeamMember } from '@/components/marketing/TeamMemberCard';
import { LinkButton } from '@/components/ui/Button';
import { readAuth } from '@/lib/auth/session';
import { PHOTOS } from '@/lib/photos';
import { ROLE_HOME } from '@/lib/roles';

export const metadata: Metadata = {
  title: 'Our team — Global Health Mentorships',
  description: 'The volunteer team running Global Health Mentorships, based across the world.',
};

export const dynamic = 'force-dynamic';

const GROUPS: { title: string; members: TeamMember[] }[] = [
  {
    title: 'Directors',
    members: [
      { name: 'Janet Michel', role: 'Director', country: 'Switzerland', linkedin: 'https://www.linkedin.com/in/janet-michel-28531892/' },
    ],
  },
  {
    title: 'Programme facilitation',
    members: [
      {
        name: 'Francis C. Oraeki',
        role: 'Team Lead, General Programme Facilitator',
        country: 'Nigeria',
        photo: '/images/photos/francis-oraeki.jpg',
        bio: 'Amb. Francis C. Oraeki is a Scientific Officer I at the National Biotechnology Research and Development Agency (NBRDA), Abuja, with a B.Sc. in Applied Microbiology and Brewing. He is also a social development and community leadership professional with many years of experience in programme coordination, research, youth leadership, advocacy, stakeholder engagement, and community development.\n\nHe serves as a Team Lead General Programme Facilitator with GHMe, President of the Network of Effective African Leaders (NEAL), Program Coordinator, Africa Women Cancer Awareness Association (AWCAA), and Global Youth Ambassador for the SDGs. His work is driven by a passion for youth empowerment, inclusive development, innovation, and sustainable impact across Africa and the globe.',
      },
      {
        name: 'Yogesh Bhamare',
        role: 'Program Facilitator',
        country: 'India',
        photo: '/images/photos/yogesh-bhamare.jpg',
        bio: 'Technical Expert & Independent Consultant — Immunization Supply Chain & Cold Chain.\n\nWith 25+ years of experience blending Engineering and Management (MBA), I specialize in building resilient, data-driven Immunization Supply Chain (ISC) and Cold Chain systems globally. My work spans pioneering national infrastructure — such as establishing India\'s National Cold Chain Resource Centre (NCCRC) and NABL-accredited QA lab — to shaping international strategy with UNICEF across South Asia, Africa, the Pacific, and the Middle East. As a UNICEF-empaneled Vaccine Management Specialist, I focus on sustainable "Green Cold Chain" solutions, solar infrastructure, and capacity development, having trained over 3,000 healthcare professionals worldwide.',
      },
      {
        name: 'Dr. Suvigya Wadhwani',
        role: 'Program Facilitator',
        country: 'India',
        photo: '/images/photos/suvigya-wadhwani.jpg',
        bio: 'An MD Community Medicine professional from India, with an interest in health equity, research, and the social and structural determinants of health.\n\nAs a Program Facilitator at Global Health Mentorships, I support mentors and mentees engage through meaningful learning experiences to grow their skills, network and impact in global health.',
      },
      {
        name: 'Safa Sajith',
        role: 'Program Facilitator, Women Mentoring Women Program',
        country: '',
        photo: '/images/photos/safa.jpg',
        bio: 'Safa Sajith is a public health professional with an MPH in Global Health from Queen\'s University Belfast. Her interests centre on global health equity, health policy, and advocacy. She has experience in public health research, health communication, community engagement, and facilitating discussions and health education sessions.',
      },
      {
        name: 'Tsion Teshome',
        role: 'Program Facilitator, Women Mentoring Women Program',
        country: 'Ethiopia',
        photo: '/images/photos/teshome.png',
        bio: 'Tsion Teshome is a medical doctor from Ethiopia, currently pursuing a master\'s in global health delivery on the global surgery track at the University of Global Health Equity, and an enthusiast of mentorship, research and advocacy.',
      },
      {
        name: 'Leah Wanjiru Muiruri',
        role: 'Program Facilitator, Women Mentoring Women Program',
        country: 'Kenya',
        photo: '/images/photos/leah.jpg',
        bio: 'Leah Wanjiru Muiruri is a psychologist, gender and development practitioner, social entrepreneur, facilitator, and community builder passionate about creating inclusive opportunities for young people and communities. Her work spans gender justice, digital inclusion, youth empowerment, mental wellbeing, civic engagement, and community-led development across Kenya and East Africa.\n\nShe is also the founder of Rooted Organics, a social enterprise rooted in African identity, natural wellness, and self-care. At the heart of her work is a belief that sustainable change begins with people, their stories, agency, and creativity.',
      },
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
            <KineticText text="Our team" className="text-label-sm uppercase tracking-[0.2em] text-secondary" />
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
                    <TeamMemberCard member={member} />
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
