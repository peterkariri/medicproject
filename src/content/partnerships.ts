/**
 * Content for the partnerships page, kept out of the page file so the site
 * assistant reads exactly what the page renders — one source, so the
 * two can never disagree.
 */
export interface Partner {
  name: string;
  /**
   * Compact name for the homepage's partner strip. Partners without one are
   * listed on /partnerships only; two chapters may share one.
   */
  short?: string;
  since?: string;
  body: string;
}

export const PARTNERS: Partner[] = [
  {
    name: 'Women in Global Health — Finland Chapter',
    short: 'Women in Global Health',
    since: 'Since 2021',
    body: 'Technical and advising partner for the Women Mentoring Women campaign, supporting the matching and facilitation of female-only mentoring groups.',
  },
  {
    name: 'Women in Global Health — India Chapter',
    short: 'Women in Global Health',
    since: 'Since 2021',
    body: 'Technical and advising partner for the Women Mentoring Women campaign alongside the Finland chapter.',
  },
  {
    name: 'Irish Global Health Network (IGHN)',
    short: 'Irish Global Health Network',
    body: 'Its Student Outreach Team, based at the Royal College of Surgeons in Dublin, works to widen global health awareness and opportunity for students across Ireland — open to any third-level student or young professional there.',
  },
  {
    name: 'UN SDSN Youth',
    short: 'UN SDSN Youth',
    since: 'Member since August 2017',
    body: 'The youth arm of the UN Sustainable Development Solutions Network, connecting young people to the Sustainable Development Goals and giving them a platform to shape how those goals get implemented regionally.',
  },
  {
    name: 'Global Health Workforce Network',
    body: 'A World Health Organization mechanism for stakeholder dialogue on health workforce policy. Global Health Mentorships is part of its Youth Hub.',
  },
  {
    name: 'Swedish Network for International Health (SNIH)',
    short: 'Swedish Network for International Health',
    since: 'Co-founder, January 2015',
    body: 'Co-founded Global Health Mentorships together with the Global Health Next Generation Network, and regularly hosts the programme at its conferences.',
  },
  {
    name: 'Global Health Next Generation Network (GHNGN)',
    short: 'Global Health Next Generation Network',
    since: 'Co-founder, January 2015',
    body: 'Co-founded Global Health Mentorships together with the Swedish Network for International Health.',
  },
  {
    name: 'Canadian Society for International Health — MentorNet',
    since: 'Since June 2016',
    body: 'A standing collaboration that has included co-authoring a book chapter on graduate global health practicums, published in a 2017 global health education text.',
  },
  {
    name: 'Rotary Club of Ryde, Australia',
    since: 'Funding partner, 2016',
    body: 'Funded our first online learning platform and programme domain in 2016 — the infrastructure the very first cohorts ran on — and later supported the mentor–mentee networking platform used today.',
  },
];
