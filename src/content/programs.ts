import { MATCH_WEIGHTS } from '@/lib/matching';
/**
 * Content for the programs page, kept out of the page file so the site
 * assistant reads exactly what the page renders — one source, so the
 * two can never disagree.
 */
export const MENTOR_POINTS = [
  'Guide a group of 2–4 students and young professionals through a five-month facilitated mentorship',
  'Exchange fresh perspectives with practitioners and peers across the global health field',
  'A monthly platform for research groups, project teams and new interventions with younger colleagues',
];

export const MENTOR_REQUIREMENTS = [
  'At least 5 years of global health work experience',
  'Comfortable working across cultural contexts and disciplines',
  'Can commit roughly 8 hours a month over the 5-month cycle',
];

export const SYP_POINTS = [
  'Structured access to senior colleagues and peers, inside and beyond your area of interest',
  'Career advice from mentors who have been exactly where you are',
  'A 5-month platform to start research groups, projects and interventions of your own',
];

export const MODULES = [
  { month: '1', title: 'Getting Started' },
  { month: '2', title: 'Critical Thinking & Analysis in Global Health' },
  { month: '3', title: 'Presentation Skills, Leadership & Networking' },
  { month: '4', title: 'Global Health Challenges' },
  { month: '5', title: 'Launching Your Career' },
];

/**
 * What the matching engine weighs, read from the engine itself.
 *
 * These were typed out by hand and have drifted from the code twice — most
 * recently still advertising "time zone overlap, 10%" after location was
 * given no weight at all. Deriving the figures from MATCH_WEIGHTS means the
 * page can only ever describe the algorithm that actually runs, and a factor
 * worth nothing simply isn't listed.
 */
const FACTOR_COPY = [
  { key: 'specialty', icon: 'target' as const, label: 'Specialty or focus area' },
  { key: 'interests', icon: 'diversity_3' as const, label: 'Shared research and professional interests' },
  { key: 'capacity', icon: 'group' as const, label: "The mentor's current capacity" },
  { key: 'language', icon: 'menu_book' as const, label: 'A shared working language' },
  { key: 'timezone', icon: 'public' as const, label: 'Time zone overlap' },
] as const;

export const MATCH_FACTORS = FACTOR_COPY.filter((f) => MATCH_WEIGHTS[f.key] > 0).map((f) => ({
  icon: f.icon,
  label: f.label,
  weight: `${MATCH_WEIGHTS[f.key]}%`,
}));
