import type { TeamMember } from '@/components/marketing/TeamMemberCard';

/**
 * Content for the team page, kept out of the page file so the site
 * assistant reads exactly what the page renders — one source, so the
 * two can never disagree.
 */
export const GROUPS: { title: string; members: TeamMember[]; note?: string }[] = [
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
    members: [],
    note: 'Content coming soon.',
  },
  {
    title: 'Research & content',
    members: [],
    note: 'Content coming soon.',
  },
];
