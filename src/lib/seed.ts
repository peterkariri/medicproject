import type {
  ArchiveEntry,
  Competency,
  Conference,
  Goal,
  Grant,
  Insight,
  Institution,
  Meeting,
  Mentorship,
  Message,
  Milestone,
  NetworkConnection,
  NetworkEvent,
  Notification,
  Person,
  Publication,
  ResearchProject,
  SeriesPoint,
  SupportArticle,
  Workspace,
} from './types';

/* -------------------------------------------------------------------------- */
/* Date helpers — everything is relative to boot so the UI never goes stale.   */
/* -------------------------------------------------------------------------- */

const BOOT = Date.now();
const DAY = 86_400_000;
const HOUR = 3_600_000;

const iso = (ms: number) => new Date(ms).toISOString();
export const daysAgo = (n: number) => iso(BOOT - n * DAY);
export const daysAhead = (n: number, atHour = 10) => {
  const d = new Date(BOOT + n * DAY);
  d.setHours(atHour, 0, 0, 0);
  return d.toISOString();
};
export const hoursAhead = (n: number) => iso(BOOT + n * HOUR);

/** Deterministic PRNG so generated cohort data is stable across restarts. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* -------------------------------------------------------------------------- */
/* Institutions                                                                */
/* -------------------------------------------------------------------------- */

export const institutions: Institution[] = [
  {
    id: 'inst-jhu',
    name: 'Johns Hopkins University School of Medicine',
    shortName: 'Johns Hopkins',
    type: 'medical-school',
    country: 'United States',
    metrics: {
      programCompletion: 94.8,
      programCompletionPrev: 92.4,
      publicationsYtd: 1248,
      residencyMatchRate: 98.2,
      firstChoicePlacement: 82,
      activeMentors: 412,
      activeMentees: 968,
    },
  },
  {
    id: 'inst-mgh',
    name: 'Massachusetts General Hospital',
    shortName: 'Mass General',
    type: 'hospital',
    country: 'United States',
    metrics: {
      programCompletion: 93.1,
      programCompletionPrev: 91.8,
      publicationsYtd: 986,
      residencyMatchRate: 97.4,
      firstChoicePlacement: 79,
      activeMentors: 356,
      activeMentees: 810,
    },
  },
  {
    id: 'inst-ucsf',
    name: 'UCSF School of Medicine',
    shortName: 'UCSF',
    type: 'medical-school',
    country: 'United States',
    metrics: {
      programCompletion: 95.2,
      programCompletionPrev: 94.1,
      publicationsYtd: 1104,
      residencyMatchRate: 97.9,
      firstChoicePlacement: 84,
      activeMentors: 388,
      activeMentees: 902,
    },
  },
];

/* -------------------------------------------------------------------------- */
/* People                                                                      */
/* -------------------------------------------------------------------------- */

export const people: Person[] = [
  // --- Mentors -------------------------------------------------------------
  {
    id: 'p-sarah-chen',
    name: 'Dr. Sarah Chen',
    role: 'mentor',
    title: 'Senior Cardiologist',
    specialty: 'Cardiology',
    stage: 'Attending',
    institutionId: 'inst-mgh',
    location: 'Boston, MA',
    languages: ['English', 'Mandarin'],
    interests: ['Interventional Cardiology', 'Clinical Trials', 'Global Health'],
    email: 'sarah.chen@ghmp.health',
    capacity: 5,
    impactScore: 98,
    mentorshipHoursYtd: 42,
  },
  {
    id: 'p-emily-rivers',
    name: 'Dr. Emily Rivers',
    role: 'mentor',
    title: 'Attending Neurologist',
    specialty: 'Neurology',
    stage: 'Attending',
    institutionId: 'inst-jhu',
    location: 'Baltimore, MD',
    languages: ['English', 'French'],
    interests: ['Neuro-immunology', 'Global Health', 'Field Medicine'],
    email: 'emily.rivers@ghmp.health',
    capacity: 4,
    impactScore: 94,
    mentorshipHoursYtd: 36,
  },
  {
    id: 'p-miriam-sterling',
    name: 'Dr. M. Sterling',
    role: 'mentor',
    title: 'Chief of Oncology',
    specialty: 'Oncology',
    stage: 'Attending',
    institutionId: 'inst-jhu',
    location: 'Baltimore, MD',
    languages: ['English'],
    interests: ['Targeted Therapies', 'Grant Writing', 'Translational Research'],
    email: 'm.sterling@ghmp.health',
    capacity: 14,
    impactScore: 98,
    mentorshipHoursYtd: 61,
  },
  {
    id: 'p-theo-vance',
    name: 'Dr. T. Vance',
    role: 'mentor',
    title: 'Emergency Medicine Lead',
    specialty: 'Emergency Medicine',
    stage: 'Attending',
    institutionId: 'inst-mgh',
    location: 'Boston, MA',
    languages: ['English', 'Spanish'],
    interests: ['Trauma Systems', 'Resident Wellbeing', 'Simulation'],
    email: 't.vance@ghmp.health',
    capacity: 10,
    impactScore: 96,
    mentorshipHoursYtd: 48,
  },
  {
    id: 'p-leena-patel',
    name: 'Dr. L. Patel',
    role: 'mentor',
    title: 'Consultant Psychiatrist',
    specialty: 'Psychiatry',
    stage: 'Attending',
    institutionId: 'inst-ucsf',
    location: 'San Francisco, CA',
    languages: ['English', 'Hindi'],
    interests: ['Physician Burnout', 'Community Psychiatry', 'Medical Education'],
    email: 'l.patel@ghmp.health',
    capacity: 16,
    impactScore: 94,
    mentorshipHoursYtd: 57,
  },
  {
    id: 'p-adrian-chen',
    name: 'Dr. A. Chen',
    role: 'mentor',
    title: 'Neurology Program Director',
    specialty: 'Neurology',
    stage: 'Attending',
    institutionId: 'inst-jhu',
    location: 'Baltimore, MD',
    languages: ['English'],
    interests: ['Stroke Medicine', 'Residency Training'],
    email: 'a.chen@ghmp.health',
    capacity: 6,
    impactScore: 71,
    mentorshipHoursYtd: 18,
  },
  {
    id: 'p-simone-williams',
    name: 'Dr. S. Williams',
    role: 'mentor',
    title: 'Pediatric Surgeon',
    specialty: 'Pediatric Surgery',
    stage: 'Attending',
    institutionId: 'inst-ucsf',
    location: 'San Francisco, CA',
    languages: ['English'],
    interests: ['Congenital Surgery', 'Global Surgery'],
    email: 's.williams@ghmp.health',
    capacity: 4,
    impactScore: 76,
    mentorshipHoursYtd: 22,
  },
  {
    id: 'p-edward-thorne',
    name: 'Dr. E. Thorne',
    role: 'mentor',
    title: 'Interventional Cardiologist',
    specialty: 'Cardiology',
    stage: 'Attending',
    institutionId: 'inst-mgh',
    location: 'Boston, MA',
    languages: ['English', 'German'],
    interests: ['Structural Heart', 'Device Trials'],
    email: 'e.thorne@ghmp.health',
    capacity: 5,
    impactScore: 69,
    mentorshipHoursYtd: 15,
  },

  // --- Mentees -------------------------------------------------------------
  {
    id: 'p-sarah-jenkins',
    name: 'Dr. Sarah Jenkins',
    role: 'mentee',
    title: 'Resident Physician',
    specialty: 'Internal Medicine',
    stage: 'PGY-2',
    institutionId: 'inst-mgh',
    location: 'Boston, MA',
    languages: ['English', 'French'],
    interests: ['Cardiology', 'Global Health', 'Health Equity'],
    email: 'sarah.jenkins@ghmp.health',
  },
  {
    id: 'p-michael-chen',
    name: 'Dr. Michael Chen',
    role: 'mentee',
    title: 'Clinical Fellow',
    specialty: 'Oncology',
    stage: 'PGY-4',
    institutionId: 'inst-jhu',
    location: 'Baltimore, MD',
    languages: ['English'],
    interests: ['Melanoma', 'Grant Writing', 'Immunotherapy'],
    email: 'michael.chen@ghmp.health',
  },
  {
    id: 'p-elena-rodriguez',
    name: 'Dr. Elena Rodriguez',
    role: 'mentee',
    title: 'Resident Physician',
    specialty: 'Neurology',
    stage: 'PGY-3',
    institutionId: 'inst-jhu',
    location: 'Baltimore, MD',
    languages: ['English', 'Spanish'],
    interests: ['Epilepsy', 'Clinical Research'],
    email: 'elena.rodriguez@ghmp.health',
  },
  {
    id: 'p-maya-roberts',
    name: 'M. Roberts',
    role: 'mentee',
    title: 'Medical Student',
    specialty: 'Neurology',
    stage: 'M4',
    institutionId: 'inst-jhu',
    location: 'Baltimore, MD',
    languages: ['English', 'French'],
    interests: ['Neuro-immunology', 'Global Health', 'Health Equity'],
    email: 'm.roberts@ghmp.health',
  },
  {
    id: 'p-priya-venkatesan',
    name: 'Priya Venkatesan',
    role: 'mentee',
    title: 'Medical Student',
    specialty: 'Neurology',
    stage: 'M4',
    institutionId: 'inst-jhu',
    location: 'Baltimore, MD',
    languages: ['English'],
    interests: ['Movement Disorders', 'Medical Education'],
    email: 'priya.venkatesan@ghmp.health',
  },
  {
    id: 'p-oliver-bennett',
    name: 'Oliver Bennett',
    role: 'mentee',
    title: 'Resident Physician',
    specialty: 'Neurology',
    stage: 'PGY-1',
    institutionId: 'inst-jhu',
    location: 'Baltimore, MD',
    languages: ['English', 'French'],
    interests: ['Stroke Medicine', 'Field Medicine'],
    email: 'oliver.bennett@ghmp.health',
  },
  {
    id: 'p-marcus-tran',
    name: 'Marcus Tran',
    role: 'mentee',
    title: 'Medical Student',
    specialty: 'Surgery',
    stage: 'M4',
    institutionId: 'inst-mgh',
    location: 'Boston, MA',
    languages: ['English', 'Vietnamese'],
    interests: ['Surgery', 'Clinical Research'],
    email: 'marcus.tran@ghmp.health',
  },
  {
    id: 'p-mark-alvez',
    name: 'Mark Alvez, MD',
    role: 'mentee',
    title: 'Resident Physician',
    specialty: 'Internal Medicine',
    stage: 'PGY-1',
    institutionId: 'inst-mgh',
    location: 'Boston, MA',
    languages: ['English', 'Portuguese'],
    interests: ['Hospital Medicine', 'Quality Improvement'],
    email: 'mark.alvez@ghmp.health',
  },
  {
    id: 'p-jonah-davies',
    name: 'J. Davies',
    role: 'mentee',
    title: 'Surgical Fellow',
    specialty: 'Pediatric Surgery',
    stage: 'Fellow',
    institutionId: 'inst-ucsf',
    location: 'San Francisco, CA',
    languages: ['English'],
    interests: ['Congenital Surgery', 'Simulation'],
    email: 'j.davies@ghmp.health',
  },
  {
    id: 'p-lena-kim',
    name: 'L. Kim',
    role: 'mentee',
    title: 'Sub-intern',
    specialty: 'Cardiology',
    stage: 'M4',
    institutionId: 'inst-mgh',
    location: 'Boston, MA',
    languages: ['English', 'Korean'],
    interests: ['Structural Heart', 'Imaging'],
    email: 'l.kim@ghmp.health',
  },

  // --- Staff ---------------------------------------------------------------
  {
    id: 'p-priya-raman',
    name: 'Priya Raman',
    role: 'coordinator',
    title: 'Program Coordinator',
    specialty: 'Global Health',
    stage: '—',
    institutionId: 'inst-jhu',
    location: 'Baltimore, MD',
    languages: ['English', 'Tamil'],
    interests: ['Programme Design', 'Retention'],
    email: 'priya.raman@ghmp.health',
  },
  {
    id: 'p-alan-whitfield',
    name: 'Dr. Alan Whitfield',
    role: 'institution',
    title: 'Dean of Academic Affairs',
    specialty: 'Internal Medicine',
    stage: '—',
    institutionId: 'inst-jhu',
    location: 'Baltimore, MD',
    languages: ['English'],
    interests: ['Curriculum Strategy', 'Outcomes'],
    email: 'alan.whitfield@ghmp.health',
  },
  {
    id: 'p-nadia-farouk',
    name: 'Nadia Farouk',
    role: 'admin',
    title: 'Platform Administrator',
    specialty: 'Global Health',
    stage: '—',
    institutionId: 'inst-jhu',
    location: 'Geneva, CH',
    languages: ['English', 'Arabic', 'French'],
    interests: ['Trust & Safety', 'Systems Health'],
    email: 'nadia.farouk@ghmp.health',
  },
];

/** The signed-in identity for each role. */
export const roleIdentity = {
  mentee: 'p-sarah-jenkins',
  mentor: 'p-sarah-chen',
  coordinator: 'p-priya-raman',
  institution: 'p-alan-whitfield',
  admin: 'p-nadia-farouk',
} as const;

/* -------------------------------------------------------------------------- */
/* Mentorships                                                                 */
/* -------------------------------------------------------------------------- */

export const mentorships: Mentorship[] = [
  {
    id: 'ms-jenkins-chen',
    mentorId: 'p-sarah-chen',
    menteeId: 'p-sarah-jenkins',
    track: 'Cardiology Residency Mentorship Track',
    startedAt: daysAgo(410),
    status: 'active',
    sessionsCompleted: 11,
    sessionsPlanned: 12,
    messagesLast30d: 26,
    lastActivityAt: daysAgo(2),
    goalsCompleted: 11,
    goalsTotal: 12,
    missedMeetings: 0,
    flags: [],
    clinicalHealth: 92,
    researchProgress: 85,
  },
  {
    id: 'ms-mchen-chen',
    mentorId: 'p-sarah-chen',
    menteeId: 'p-michael-chen',
    track: 'Oncology Research Track',
    startedAt: daysAgo(280),
    status: 'active',
    sessionsCompleted: 6,
    sessionsPlanned: 10,
    messagesLast30d: 12,
    lastActivityAt: daysAgo(5),
    goalsCompleted: 4,
    goalsTotal: 8,
    missedMeetings: 1,
    flags: [],
    clinicalHealth: 88,
    researchProgress: 65,
  },
  {
    id: 'ms-rodriguez-chen',
    mentorId: 'p-sarah-chen',
    menteeId: 'p-elena-rodriguez',
    track: 'Neurology Clinical Track',
    startedAt: daysAgo(320),
    status: 'active',
    sessionsCompleted: 9,
    sessionsPlanned: 10,
    messagesLast30d: 20,
    lastActivityAt: daysAgo(3),
    goalsCompleted: 7,
    goalsTotal: 8,
    missedMeetings: 0,
    flags: [],
    clinicalHealth: 95,
    researchProgress: 90,
  },
  {
    id: 'ms-roberts-achen',
    mentorId: 'p-adrian-chen',
    menteeId: 'p-maya-roberts',
    track: 'Neurology Residency Track',
    startedAt: daysAgo(160),
    status: 'active',
    sessionsCompleted: 3,
    sessionsPlanned: 10,
    messagesLast30d: 3,
    lastActivityAt: daysAgo(14),
    goalsCompleted: 2,
    goalsTotal: 9,
    missedMeetings: 2,
    flags: [],
    clinicalHealth: 61,
    researchProgress: 34,
  },
  {
    id: 'ms-davies-williams',
    mentorId: 'p-simone-williams',
    menteeId: 'p-jonah-davies',
    track: 'Pediatric Surgery Fellowship',
    startedAt: daysAgo(190),
    status: 'active',
    sessionsCompleted: 3,
    sessionsPlanned: 9,
    messagesLast30d: 4,
    lastActivityAt: daysAgo(9),
    goalsCompleted: 2,
    goalsTotal: 8,
    missedMeetings: 1,
    flags: ['flagged-communication'],
    clinicalHealth: 64,
    researchProgress: 41,
  },
  {
    id: 'ms-kim-thorne',
    mentorId: 'p-edward-thorne',
    menteeId: 'p-lena-kim',
    track: 'Cardiology Sub-internship',
    startedAt: daysAgo(120),
    status: 'active',
    sessionsCompleted: 4,
    sessionsPlanned: 10,
    messagesLast30d: 6,
    lastActivityAt: daysAgo(9),
    goalsCompleted: 3,
    goalsTotal: 8,
    missedMeetings: 3,
    flags: [],
    clinicalHealth: 66,
    researchProgress: 44,
  },
  {
    id: 'ms-tran-rivers',
    mentorId: 'p-emily-rivers',
    menteeId: 'p-marcus-tran',
    track: 'Specialty Exploration Track',
    startedAt: daysAgo(95),
    status: 'active',
    sessionsCompleted: 5,
    sessionsPlanned: 8,
    messagesLast30d: 14,
    lastActivityAt: daysAgo(4),
    goalsCompleted: 4,
    goalsTotal: 6,
    missedMeetings: 0,
    flags: [],
    clinicalHealth: 80,
    researchProgress: 58,
  },
  {
    id: 'ms-venkatesan-rivers',
    mentorId: 'p-emily-rivers',
    menteeId: 'p-priya-venkatesan',
    track: 'Neurology Residency Preparation',
    startedAt: daysAgo(200),
    status: 'active',
    sessionsCompleted: 7,
    sessionsPlanned: 9,
    messagesLast30d: 16,
    lastActivityAt: daysAgo(3),
    goalsCompleted: 5,
    goalsTotal: 7,
    missedMeetings: 0,
    flags: [],
    clinicalHealth: 86,
    researchProgress: 62,
  },
  {
    id: 'ms-bennett-rivers',
    mentorId: 'p-emily-rivers',
    menteeId: 'p-oliver-bennett',
    track: 'Stroke Medicine Track',
    startedAt: daysAgo(150),
    status: 'active',
    sessionsCompleted: 6,
    sessionsPlanned: 8,
    messagesLast30d: 18,
    lastActivityAt: daysAgo(2),
    goalsCompleted: 4,
    goalsTotal: 6,
    missedMeetings: 0,
    flags: [],
    clinicalHealth: 84,
    researchProgress: 55,
  },
  {
    id: 'ms-alvez-vance',
    mentorId: 'p-theo-vance',
    menteeId: 'p-mark-alvez',
    track: 'Internal Medicine Foundations',
    startedAt: daysAgo(140),
    status: 'active',
    sessionsCompleted: 2,
    sessionsPlanned: 8,
    messagesLast30d: 3,
    lastActivityAt: daysAgo(12),
    goalsCompleted: 1,
    goalsTotal: 6,
    missedMeetings: 2,
    flags: [],
    clinicalHealth: 58,
    researchProgress: 30,
  },
];

/* -------------------------------------------------------------------------- */
/* Generated cohort — gives the coordinator/admin views a realistic population */
/* -------------------------------------------------------------------------- */

const FIRST = [
  'Amara', 'Noor', 'Diego', 'Hana', 'Tomas', 'Ines', 'Kwame', 'Lucia', 'Omar', 'Sofia',
  'Ravi', 'Mei', 'Jonas', 'Aisha', 'Pierre', 'Yuki', 'Nadia', 'Ethan', 'Priya', 'Caleb',
  'Zara', 'Mateo', 'Freya', 'Idris', 'Talia', 'Otto', 'Rosa', 'Kiran', 'Elsa', 'Hugo',
];
const LAST = [
  'Okonkwo', 'Haddad', 'Ferreira', 'Watanabe', 'Novak', 'Rossi', 'Mensah', 'Duarte', 'Karim', 'Lindqvist',
  'Iyer', 'Zhang', 'Berg', 'Mwangi', 'Dubois', 'Sato', 'Ali', 'Brennan', 'Nair', 'Whitmore',
];
const SPECIALTIES = [
  'Internal Medicine', 'Cardiology', 'Neurology', 'Oncology', 'Surgery',
  'Pediatrics', 'Emergency Medicine', 'Psychiatry',
] as const;
const TRACKS = [
  'Residency Preparation', 'Fellowship Track', 'Research Mentorship',
  'Clinical Skills Track', 'Global Health Elective', 'Leadership Track',
];

/**
 * Builds the wider platform population. Tuned so that exactly 24 mentorships
 * fall into the "at risk" band (< 43), matching the coordinator queue KPI.
 */
function generateCohort() {
  const rand = mulberry32(20240517);
  const extraPeople: Person[] = [];
  const extraMentorships: Mentorship[] = [];

  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)]!;

  const mentorIds: string[] = [];
  for (let i = 0; i < 24; i += 1) {
    const id = `p-gen-mentor-${i}`;
    mentorIds.push(id);
    extraPeople.push({
      id,
      name: `Dr. ${pick(FIRST)} ${pick(LAST)}`,
      role: 'mentor',
      title: 'Attending Physician',
      specialty: pick(SPECIALTIES),
      stage: 'Attending',
      institutionId: pick(institutions).id,
      location: 'Remote',
      languages: ['English'],
      interests: ['Clinical Teaching'],
      email: `gen.mentor.${i}@ghmp.health`,
      capacity: 3 + Math.floor(rand() * 5),
      impactScore: 60 + Math.floor(rand() * 38),
      mentorshipHoursYtd: 10 + Math.floor(rand() * 50),
    });
  }

  // 20 healthy/steady pairs, then 20 struggling pairs.
  for (let i = 0; i < 40; i += 1) {
    const struggling = i >= 20;
    const menteeId = `p-gen-mentee-${i}`;
    extraPeople.push({
      id: menteeId,
      name: `${pick(FIRST)} ${pick(LAST)}`,
      role: 'mentee',
      title: rand() > 0.5 ? 'Resident Physician' : 'Medical Student',
      specialty: pick(SPECIALTIES),
      stage: rand() > 0.5 ? `PGY-${1 + Math.floor(rand() * 4)}` : `M${3 + Math.floor(rand() * 2)}`,
      institutionId: pick(institutions).id,
      location: 'Remote',
      languages: ['English'],
      interests: ['Clinical Training'],
      email: `gen.mentee.${i}@ghmp.health`,
    });

    const planned = 8 + Math.floor(rand() * 5);
    const goalsTotal = 6 + Math.floor(rand() * 5);
    extraMentorships.push({
      id: `ms-gen-${i}`,
      mentorId: mentorIds[i % mentorIds.length]!,
      menteeId,
      track: pick(TRACKS),
      startedAt: daysAgo(90 + Math.floor(rand() * 300)),
      status: 'active',
      sessionsCompleted: struggling
        ? Math.floor(planned * (0.15 + rand() * 0.2))
        : Math.floor(planned * (0.7 + rand() * 0.3)),
      sessionsPlanned: planned,
      messagesLast30d: struggling ? Math.floor(rand() * 6) : 12 + Math.floor(rand() * 20),
      lastActivityAt: daysAgo(struggling ? 8 + Math.floor(rand() * 16) : 1 + Math.floor(rand() * 5)),
      goalsCompleted: struggling
        ? Math.floor(goalsTotal * rand() * 0.3)
        : Math.floor(goalsTotal * (0.6 + rand() * 0.4)),
      goalsTotal,
      missedMeetings: struggling ? 1 + Math.floor(rand() * 3) : Math.floor(rand() * 2),
      flags: struggling && rand() > 0.6 ? ['flagged-communication'] : [],
      clinicalHealth: struggling ? 50 + Math.floor(rand() * 20) : 78 + Math.floor(rand() * 20),
      researchProgress: struggling ? 25 + Math.floor(rand() * 25) : 60 + Math.floor(rand() * 38),
    });
  }

  return { extraPeople, extraMentorships };
}

const cohort = generateCohort();
export const generatedPeople = cohort.extraPeople;
export const generatedMentorships = cohort.extraMentorships;

/* -------------------------------------------------------------------------- */
/* Meetings                                                                    */
/* -------------------------------------------------------------------------- */

export const meetings: Meeting[] = [
  {
    id: 'mt-1',
    mentorshipId: 'ms-jenkins-chen',
    title: 'Case Review & Mentoring',
    startsAt: hoursAhead(62),
    durationMin: 60,
    status: 'scheduled',
    modality: 'video',
  },
  {
    id: 'mt-2',
    mentorshipId: 'ms-jenkins-chen',
    title: 'Quarterly Review',
    startsAt: daysAhead(9, 10),
    durationMin: 60,
    status: 'scheduled',
    modality: 'video',
  },
  {
    id: 'mt-3',
    mentorshipId: 'ms-mchen-chen',
    title: 'Proposal Draft Sync',
    startsAt: daysAhead(11, 14),
    durationMin: 45,
    status: 'scheduled',
    modality: 'video',
  },
  {
    id: 'mt-4',
    mentorshipId: 'ms-rodriguez-chen',
    title: 'Career Mapping Review',
    startsAt: daysAhead(4, 10),
    durationMin: 60,
    status: 'scheduled',
    modality: 'video',
  },
  {
    id: 'mt-5',
    mentorshipId: 'ms-jenkins-chen',
    title: 'Laparoscopic Technique Debrief',
    startsAt: daysAgo(9),
    durationMin: 60,
    status: 'completed',
    modality: 'video',
  },
  {
    id: 'mt-6',
    mentorshipId: 'ms-tran-rivers',
    title: 'Specialty Exploration Check-in',
    startsAt: daysAhead(6, 16),
    durationMin: 30,
    status: 'scheduled',
    modality: 'video',
  },
  {
    id: 'mt-7',
    mentorshipId: 'ms-roberts-achen',
    title: 'Re-engagement Session',
    startsAt: daysAhead(2, 9),
    durationMin: 30,
    status: 'scheduled',
    modality: 'video',
  },
];

/* -------------------------------------------------------------------------- */
/* Workspaces                                                                  */
/* -------------------------------------------------------------------------- */

export const workspaces: Workspace[] = [
  {
    mentorshipId: 'ms-jenkins-chen',
    synthesis: {
      sessionDate: daysAgo(9),
      paragraphs: [
        'Dr. Chen and Sarah discussed the progression of laparoscopic suturing techniques. Sarah has shown a 15% improvement in completion time based on simulator data.',
        'Primary concern raised: fatigue during extended robotic procedures. Dr. Chen suggested specific ergonomic adjustments and micro-breaks.',
      ],
      keyTakeaway: 'Ready to assist on complex anterior resections next month.',
      tags: ['Operative Skills', 'Ergonomics', 'Simulation'],
    },
    notes:
      'Focus Areas for Q4\n• Improve efficiency in port placement.\n• Review recent literature on robotic vs. laparoscopic outcomes for colorectal procedures.\n\nNeed to schedule a dedicated session just for reviewing the difficult cases from last week. Specifically, patient case #8492.',
    notesUpdatedAt: daysAgo(2),
    agenda: [
      { id: 'ag-1', text: 'Review Case Study: Robot-Assisted Hernia Repair', done: false },
      { id: 'ag-2', text: 'Discuss Research Proposal Draft', done: false },
      { id: 'ag-3', text: 'Check-in on well-being and rotation schedule', done: true },
    ],
    actionItems: [
      {
        id: 'ai-1',
        text: 'Submit abstract to surgical conference',
        dueAt: daysAhead(0, 23),
        assigneeId: 'p-sarah-jenkins',
        done: false,
      },
      {
        id: 'ai-2',
        text: 'Upload simulator logs for Q3',
        dueAt: daysAhead(7, 17),
        assigneeId: 'p-sarah-jenkins',
        done: false,
      },
      {
        id: 'ai-3',
        text: 'Share ergonomics reading list',
        dueAt: daysAgo(3),
        assigneeId: 'p-sarah-chen',
        done: true,
      },
    ],
    files: [
      {
        id: 'f-1',
        name: 'Hernia_Guidelines.pdf',
        kind: 'pdf',
        sizeKb: 2480,
        uploadedAt: daysAgo(12),
        uploadedBy: 'p-sarah-chen',
      },
      {
        id: 'f-2',
        name: 'Scan_Annotated.png',
        kind: 'image',
        sizeKb: 1180,
        uploadedAt: daysAgo(8),
        uploadedBy: 'p-sarah-jenkins',
      },
      {
        id: 'f-3',
        name: 'Simulator_Logs_Q3.csv',
        kind: 'data',
        sizeKb: 96,
        uploadedAt: daysAgo(4),
        uploadedBy: 'p-sarah-jenkins',
      },
    ],
  },
  {
    mentorshipId: 'ms-mchen-chen',
    synthesis: {
      sessionDate: daysAgo(16),
      paragraphs: [
        'Reviewed the NIH grant narrative. The specific aims are strong but the statistical plan needs a power calculation before resubmission.',
        'Michael flagged competing clinical duties as the main constraint on writing time; agreed to protect two half-days per month.',
      ],
      keyTakeaway: 'Resubmission blocked on the biostatistics review — book that this week.',
      tags: ['Grant Writing', 'Oncology', 'Workload'],
    },
    notes:
      'Grant Proposal: Oncology\n• Tighten specific aims to three.\n• Request biostatistics consult.\n• Draft budget justification.',
    notesUpdatedAt: daysAgo(6),
    agenda: [
      { id: 'ag-4', text: 'Walk through revised specific aims', done: false },
      { id: 'ag-5', text: 'Agree protected writing time', done: true },
    ],
    actionItems: [
      {
        id: 'ai-4',
        text: 'Book biostatistics consult',
        dueAt: daysAhead(3, 12),
        assigneeId: 'p-michael-chen',
        done: false,
      },
    ],
    files: [
      {
        id: 'f-4',
        name: 'NIH_Aims_v3.pdf',
        kind: 'pdf',
        sizeKb: 640,
        uploadedAt: daysAgo(16),
        uploadedBy: 'p-michael-chen',
      },
    ],
  },
];

/* -------------------------------------------------------------------------- */
/* Goals awaiting mentor approval                                              */
/* -------------------------------------------------------------------------- */

export const goals: Goal[] = [
  {
    id: 'g-1',
    mentorshipId: 'ms-jenkins-chen',
    menteeId: 'p-sarah-jenkins',
    title: 'Phase II Trial Submission',
    detail: 'Submit the phase II protocol to the IRB before the end of the quarter.',
    submittedAt: daysAgo(2),
    status: 'pending',
  },
  {
    id: 'g-2',
    mentorshipId: 'ms-mchen-chen',
    menteeId: 'p-michael-chen',
    title: 'Grant Proposal: Oncology',
    detail: 'Complete the NIH R01 resubmission narrative and budget justification.',
    submittedAt: daysAgo(3),
    status: 'pending',
  },
  {
    id: 'g-3',
    mentorshipId: 'ms-rodriguez-chen',
    menteeId: 'p-elena-rodriguez',
    title: 'Epilepsy Registry Audit',
    detail: 'Audit 200 consecutive registry entries and report data quality findings.',
    submittedAt: daysAgo(5),
    status: 'pending',
  },
  {
    id: 'g-4',
    mentorshipId: 'ms-jenkins-chen',
    menteeId: 'p-sarah-jenkins',
    title: 'Complete Simulation Curriculum',
    detail: 'Finish all twelve modules of the laparoscopic simulation curriculum.',
    submittedAt: daysAgo(40),
    status: 'approved',
  },
];

/* -------------------------------------------------------------------------- */
/* Career roadmap + competencies                                               */
/* -------------------------------------------------------------------------- */

export const milestones: Milestone[] = [
  {
    id: 'ms-1',
    userId: 'p-sarah-jenkins',
    title: 'Residency Match',
    description: 'Matched into Internal Medicine at Mass General.',
    period: 'Q1 2024',
    status: 'completed',
    progress: 100,
    dueLabel: 'Completed',
  },
  {
    id: 'ms-2',
    userId: 'p-sarah-jenkins',
    title: 'Board Certification Prep',
    description: 'Completed all preliminary mock exams with top 10% scoring.',
    period: 'Q3 2024',
    status: 'completed',
    progress: 100,
    dueLabel: 'Completed',
  },
  {
    id: 'ms-3',
    userId: 'p-sarah-jenkins',
    title: 'Research Paper Submission',
    description: 'First-author submission to a peer-reviewed cardiology journal.',
    period: 'Q1 2025',
    status: 'current',
    progress: 60,
    dueLabel: 'Due in 3 weeks',
  },
  {
    id: 'ms-4',
    userId: 'p-sarah-jenkins',
    title: 'Fellowship Application',
    description: 'Assemble letters of recommendation and personal statement.',
    period: 'Year 3',
    status: 'upcoming',
    progress: 0,
    dueLabel: 'Year 3',
  },
  {
    id: 'ms-5',
    userId: 'p-sarah-jenkins',
    title: 'First Author Publication',
    description: 'Target submission to the Journal of Surgical Research.',
    period: 'Q4 2025',
    status: 'upcoming',
    progress: 0,
    dueLabel: 'Q4 2025',
  },
];

export const competencies: Competency[] = [
  {
    id: 'c-1',
    userId: 'p-sarah-jenkins',
    label: 'Clinical Competency',
    value: 75,
    unit: '%',
    note: 'On track for PGY-2',
    tone: 'info',
  },
  {
    id: 'c-2',
    userId: 'p-sarah-jenkins',
    label: 'Research Hours',
    value: 40,
    unit: 'h',
    note: '10h remaining this month',
    tone: 'secondary',
  },
  {
    id: 'c-3',
    userId: 'p-sarah-jenkins',
    label: 'Clinical Research',
    value: 75,
    unit: '%',
    note: 'Protocol design and data handling',
    tone: 'info',
  },
  {
    id: 'c-4',
    userId: 'p-sarah-jenkins',
    label: 'Patient Communication',
    value: 88,
    unit: '%',
    note: 'Consistently strong feedback',
    tone: 'secondary',
  },
];

/* -------------------------------------------------------------------------- */
/* Research portfolio                                                          */
/* -------------------------------------------------------------------------- */

export const researchProjects: ResearchProject[] = [
  {
    id: 'rp-1',
    ownerId: 'p-sarah-jenkins',
    title: 'Cardiovascular Outcomes in High-Risk Patient Demographics',
    stage: 'Data Collection',
    coAuthorIds: ['p-sarah-chen', 'p-elena-rodriguez'],
    extraAuthors: 2,
    deadlineLabel: 'NEJM Submission — Dec 15',
    urgent: true,
  },
  {
    id: 'rp-2',
    ownerId: 'p-sarah-jenkins',
    title: 'Efficacy of Novel ML Algorithms in Early Sepsis Detection',
    stage: 'IRB Pending',
    coAuthorIds: ['p-miriam-sterling'],
    extraAuthors: 0,
    deadlineLabel: 'Awaiting Committee Review',
    urgent: false,
  },
  {
    id: 'rp-3',
    ownerId: 'p-sarah-jenkins',
    title: 'Novel Targeted Therapies for Early Stage Melanoma',
    stage: 'Under Review',
    coAuthorIds: ['p-michael-chen', 'p-miriam-sterling'],
    extraAuthors: 1,
    deadlineLabel: 'NIH Grant — $1.2M requested',
    urgent: false,
  },
];

export const publications: Publication[] = [
  {
    id: 'pb-1',
    ownerId: 'p-sarah-jenkins',
    title: 'Longitudinal Analysis of Telehealth Efficacy in Rural Clinics',
    journal: 'JAMA Network Open',
    date: 'Oct 2024',
    impactFactor: 5.2,
    citations: 14,
    coAuthorIds: ['p-sarah-chen'],
    status: 'published',
  },
  {
    id: 'pb-2',
    ownerId: 'p-sarah-jenkins',
    title: 'Pediatric Asthma Management Guidelines Update',
    journal: 'Pediatrics',
    date: 'Aug 2024',
    impactFactor: 3.8,
    citations: 6,
    coAuthorIds: [],
    status: 'published',
  },
  {
    id: 'pb-3',
    ownerId: 'p-sarah-chen',
    title: 'Cardiovascular Outcomes in High-Risk Patient Demographics',
    journal: 'NEJM',
    date: 'Aug 2024',
    impactFactor: 96.2,
    citations: 4,
    coAuthorIds: ['p-sarah-jenkins'],
    status: 'published',
  },
  {
    id: 'pb-4',
    ownerId: 'p-sarah-chen',
    title: 'Novel Targeted Therapies for Early Stage Melanoma',
    journal: 'NIH Grant Proposal',
    date: 'In review',
    impactFactor: 0,
    citations: 0,
    coAuthorIds: ['p-michael-chen'],
    status: 'in-review',
    fundingLabel: '$1.2M Requested',
  },
];

export const grants: Grant[] = [
  {
    id: 'gr-1',
    title: 'NIH R01 Research Project Grant',
    funder: 'National Institutes of Health',
    amountLabel: '$250k/yr',
    description:
      'Supports discrete, specified, circumscribed projects in areas representing the specific interests and competencies of the investigator(s).',
    matchScore: 92,
    dueLabel: 'Due in 45 days',
    urgent: true,
  },
  {
    id: 'gr-2',
    title: 'AHA Career Development Award',
    funder: 'American Heart Association',
    amountLabel: '$231k total',
    description:
      "Supports highly promising healthcare and academic professionals in the early years of one's first professional appointment.",
    matchScore: 85,
    dueLabel: 'Due Feb 2025',
    urgent: false,
  },
  {
    id: 'gr-3',
    title: 'WHO Global Health Research Fellowship',
    funder: 'World Health Organization',
    amountLabel: '$90k / 12 months',
    description:
      'Funds early-career clinicians conducting implementation research in low-resource settings, with a field placement component.',
    matchScore: 78,
    dueLabel: 'Due Mar 2025',
    urgent: false,
  },
];

export const conferences: Conference[] = [
  {
    id: 'cf-1',
    name: 'AHA Scientific Sessions',
    location: 'Philadelphia, PA',
    dateLabel: 'Nov 10–14, 2024',
    status: 'accepted',
    note: 'Oral Presentation',
  },
  {
    id: 'cf-2',
    name: 'ACC Annual Scientific Session',
    location: 'Atlanta, GA',
    dateLabel: 'Abstract due Jan 15, 2025',
    status: 'abstract-due',
    note: 'Drafting Abstract',
  },
  {
    id: 'cf-3',
    name: 'WHO Global Health Summit',
    location: 'Geneva, CH',
    dateLabel: 'Registration closes in 12 days',
    status: 'submitted',
    note: 'Early-bird registration',
  },
];

/* -------------------------------------------------------------------------- */
/* Network, archive, support                                                   */
/* -------------------------------------------------------------------------- */

export const networkConnections: NetworkConnection[] = [
  {
    id: 'nc-1',
    personId: 'p-emily-rivers',
    relationship: 'Attending Neurologist · Johns Hopkins',
    mutuals: 12,
    status: 'suggested',
    reason: 'Leads a field clinic in Senegal — aligned with your Global Health elective.',
  },
  {
    id: 'nc-2',
    personId: 'p-miriam-sterling',
    relationship: 'Chief of Oncology · Johns Hopkins',
    mutuals: 8,
    status: 'suggested',
    reason: 'Top-ranked mentor for grant writing; 12 active mentees.',
  },
  {
    id: 'nc-3',
    personId: 'p-elena-rodriguez',
    relationship: 'Resident Physician · Johns Hopkins',
    mutuals: 5,
    status: 'connected',
    reason: 'Co-author on your cardiovascular outcomes protocol.',
  },
  {
    id: 'nc-4',
    personId: 'p-theo-vance',
    relationship: 'Emergency Medicine Lead · Mass General',
    mutuals: 3,
    status: 'pending',
    reason: 'Invited you to the resident wellbeing working group.',
  },
  {
    id: 'nc-5',
    personId: 'p-leena-patel',
    relationship: 'Consultant Psychiatrist · UCSF',
    mutuals: 2,
    status: 'suggested',
    reason: 'Runs the physician burnout peer-support programme.',
  },
];

export const networkEvents: NetworkEvent[] = [
  {
    id: 'ne-1',
    name: 'WHO Global Health Summit',
    location: 'Geneva, Switzerland',
    dateLabel: 'Next month · early-bird closes in 12 days',
    attendees: 1840,
    tag: 'Global Health',
  },
  {
    id: 'ne-2',
    name: 'Cardiology Residents Forum',
    location: 'Virtual',
    dateLabel: 'In 3 weeks',
    attendees: 420,
    tag: 'Cardiology',
  },
  {
    id: 'ne-3',
    name: 'Global Surgery Working Group',
    location: 'Boston, MA',
    dateLabel: 'In 6 weeks',
    attendees: 96,
    tag: 'Surgery',
  },
];

export const archiveEntries: ArchiveEntry[] = [
  {
    id: 'ar-1',
    title: 'Preclinical Mentorship — Dr. R. Ellison',
    kind: 'mentorship',
    closedAt: daysAgo(420),
    summary: 'Two-year preclinical mentorship completed with 18 sessions and 6 goals met.',
  },
  {
    id: 'ar-2',
    title: 'Q2 Programme Health Report',
    kind: 'report',
    closedAt: daysAgo(120),
    summary: 'Cohort retention 91%; neurology mentor supply flagged as the leading constraint.',
  },
  {
    id: 'ar-3',
    title: 'Telehealth Efficacy Study',
    kind: 'project',
    closedAt: daysAgo(210),
    summary: 'Published in JAMA Network Open; 14 citations to date.',
  },
  {
    id: 'ar-4',
    title: 'Session — Ergonomics & Fatigue',
    kind: 'session',
    closedAt: daysAgo(60),
    summary: 'Archived transcript and AI synthesis from the extended robotics debrief.',
  },
];

/** Opening message history for the seeded pairings. */
export const messages: Message[] = [
  {
    id: 'msg-1',
    mentorshipId: 'ms-jenkins-chen',
    authorId: 'p-sarah-chen',
    body: 'Uploaded the annotated scan from Tuesday — look at the port placement on slide 4 before we meet.',
    createdAt: daysAgo(3),
    readBy: ['p-sarah-jenkins'],
  },
  {
    id: 'msg-2',
    mentorshipId: 'ms-jenkins-chen',
    authorId: 'p-sarah-jenkins',
    body: 'Reviewed it. The ergonomics point makes sense — I have blocked two half-days for the simulator this week.',
    createdAt: daysAgo(2),
    readBy: ['p-sarah-chen'],
  },
  {
    id: 'msg-3',
    mentorshipId: 'ms-jenkins-chen',
    authorId: 'p-sarah-chen',
    body: 'Good. Bring the abstract draft to the next session and we will tighten the methods together.',
    createdAt: daysAgo(1),
    readBy: [],
  },
  {
    id: 'msg-4',
    mentorshipId: 'ms-mchen-chen',
    authorId: 'p-michael-chen',
    body: 'Biostatistics consult is booked for Thursday. I will send the revised aims tonight.',
    createdAt: daysAgo(4),
    readBy: [],
  },
];

export const supportArticles: SupportArticle[] = [
  {
    id: 'sa-1',
    category: 'Mentorship',
    question: 'How is the mentorship health score calculated?',
    answer:
      'The score blends meeting cadence (30%), goal completion (25%), message engagement (20%), recency of activity (15%) and reliability — missed meetings and flags (10%). Anything below 43 enters the coordinator intervention queue.',
  },
  {
    id: 'sa-2',
    category: 'Matching',
    question: 'How does the matching engine rank mentors?',
    answer:
      'Compatibility weighs specialty alignment, shared research interests, language overlap, geography and the mentor’s remaining capacity. Every recommendation ships with the reasoning that produced it, and coordinators can always override manually.',
  },
  {
    id: 'sa-3',
    category: 'Meetings',
    question: 'Can I edit shared notes after a session?',
    answer:
      'Yes. Shared notes are collaborative and save automatically. Every change is timestamped, and the previous version is retained in the Archive.',
  },
  {
    id: 'sa-4',
    category: 'Privacy',
    question: 'Who can see my career roadmap?',
    answer:
      'Your roadmap is visible to you and your assigned mentor. Programme coordinators see aggregate progress only; institutions see anonymised cohort outcomes.',
  },
  {
    id: 'sa-5',
    category: 'Account',
    question: 'How do I switch between roles?',
    answer:
      'Use the role switcher in the sidebar footer. Role changes are scoped to your session and only expose the dashboards your account is entitled to.',
  },
];

/* -------------------------------------------------------------------------- */
/* Notifications + AI insights                                                 */
/* -------------------------------------------------------------------------- */

export const notifications: Notification[] = [
  {
    id: 'n-1',
    audience: ['mentee'],
    title: 'New clinical trial notes',
    body: 'Dr. Sarah Chen uploaded new clinical trial notes for your review.',
    createdAt: daysAgo(0.2),
    read: false,
    tone: 'info',
    href: '/workspace',
  },
  {
    id: 'n-2',
    audience: ['mentee'],
    title: 'Action item due today',
    body: 'Submit abstract to surgical conference — due end of day.',
    createdAt: daysAgo(0.5),
    read: false,
    tone: 'risk',
    href: '/workspace',
  },
  {
    id: 'n-3',
    audience: ['mentor'],
    title: '3 goals awaiting review',
    body: 'Sarah Jenkins, Michael Chen and Elena Rodriguez submitted goals for approval.',
    createdAt: daysAgo(1),
    read: false,
    tone: 'risk',
    href: '/dashboard',
  },
  {
    id: 'n-4',
    audience: ['coordinator', 'admin'],
    title: 'Dropout risk threshold crossed',
    body: '24 mentorship pairs are now below the 43% health threshold.',
    createdAt: daysAgo(1.2),
    read: false,
    tone: 'error',
    href: '/interventions',
  },
  {
    id: 'n-5',
    audience: ['mentee', 'mentor', 'coordinator', 'institution', 'admin'],
    title: 'Platform maintenance complete',
    body: 'Scheduled maintenance finished. All matching services are operating normally.',
    createdAt: daysAgo(3),
    read: true,
    tone: 'success',
  },
  {
    id: 'n-6',
    audience: ['institution'],
    title: 'Cohort report ready',
    body: 'The current academic year performance export is ready to download.',
    createdAt: daysAgo(2),
    read: false,
    tone: 'info',
    href: '/institution',
  },
];

export const insights: Insight[] = [
  {
    id: 'in-1',
    audience: ['mentee'],
    eyebrow: 'AI Insight',
    title: 'Network Expansion Opportunity',
    body: 'Based on your interest in global cardiology, consider attending the WHO Global Health Summit in Geneva next month. Early bird registration ends soon.',
    primaryAction: 'View Event Details',
    secondaryAction: 'Dismiss',
    dismissed: false,
  },
  {
    id: 'in-2',
    audience: ['coordinator', 'admin'],
    eyebrow: 'AI Insight',
    title: 'Specialty Gap Detected',
    body: 'Increase recruitment for Neurology mentors. We predict a 15% deficit in available mentors for upcoming residency applicants based on current matching trends.',
    primaryAction: 'Start Campaign',
    secondaryAction: 'Dismiss',
    dismissed: false,
  },
  {
    id: 'in-3',
    audience: ['mentor'],
    eyebrow: 'AI Insight',
    title: 'Intervention suggested for Michael Chen',
    body: 'Research progress has stalled at 65% while clinical health remains strong. A focused 30-minute writing sprint session is the highest-leverage next step.',
    primaryAction: 'Schedule Session',
    secondaryAction: 'Dismiss',
    dismissed: false,
  },
  {
    id: 'in-4',
    audience: ['institution'],
    eyebrow: 'AI Insight',
    title: 'First-choice placement is the lagging metric',
    body: 'Match rate is stable at 98.2% but first-choice placement trails peer institutions by 4 points. Earlier specialty exposure correlates most strongly with improvement.',
    primaryAction: 'Open Analysis',
    secondaryAction: 'Dismiss',
    dismissed: false,
  },
];

/* -------------------------------------------------------------------------- */
/* Analytics                                                                   */
/* -------------------------------------------------------------------------- */

/** Coordinator engagement: sessions vs messages. */
export const engagementSeries: SeriesPoint[] = [
  { label: 'Jan', value: 4000, secondary: 2000 },
  { label: 'Feb', value: 4500, secondary: 3000 },
  { label: 'Mar', value: 3500, secondary: 2500 },
  { label: 'Apr', value: 6000, secondary: 4000 },
  { label: 'May', value: 5500, secondary: 5000 },
  { label: 'Jun', value: 7500, secondary: 6500 },
];

/** Mentor hours contributed, year to date. */
export const mentorHoursSeries: SeriesPoint[] = [
  { label: 'Jan', value: 18 },
  { label: 'Mar', value: 22 },
  { label: 'May', value: 12 },
  { label: 'Jul', value: 34 },
  { label: 'Sep', value: 26 },
  { label: 'Nov', value: 40 },
];

/** Admin monthly active users, in thousands. */
export const mauSeries: SeriesPoint[] = [
  { label: 'Jan', value: 12.4 },
  { label: 'Feb', value: 13.1 },
  { label: 'Mar', value: 14.0 },
  { label: 'Apr', value: 15.6 },
  { label: 'May', value: 16.9 },
  { label: 'Jun', value: 18.2 },
];

/** Institution cohort outcomes. */
export const cohortOutcomeSeries: SeriesPoint[] = [
  { label: '2020', value: 91.2 },
  { label: '2021', value: 92.0 },
  { label: '2022', value: 92.4 },
  { label: '2023', value: 93.6 },
  { label: '2024', value: 94.8 },
];

export const specialtyDistribution = [
  { label: 'Internal Medicine', value: 32, tone: 'primary' as const, highNeed: false },
  { label: 'Surgery (General)', value: 24, tone: 'info' as const, highNeed: false },
  { label: 'Pediatrics', value: 18, tone: 'secondary' as const, highNeed: false },
  { label: 'Psychiatry', value: 17, tone: 'outline' as const, highNeed: false },
  { label: 'Neurology', value: 9, tone: 'error' as const, highNeed: true },
];

/** Platform-wide aggregates shown on the admin console. */
export const platformStats = {
  totalUsers: 24592,
  mentors: 8230,
  mentees: 15102,
  admins: 1260,
  activeInstitutions: 483,
  hospitals: 312,
  medSchools: 171,
  institutionGrowthQuarter: 12,
  mau: 18200,
  mauGrowth: 4.2,
  uptime: 99.98,
  medianMatchTimeHours: 31,
  openIncidents: 0,
  storageUsedTb: 42.6,
};

/** Coordinator programme-level aggregates. */
export const programmeStats = {
  totalMentors: 1492,
  mentorGrowthMonth: 12,
  activeMentorships: 3845,
  engagementRate: 89,
};
