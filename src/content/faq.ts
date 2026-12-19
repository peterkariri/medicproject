import { MATCH_FACTORS } from '@/content/programs';
import { COHORT, longDate } from '@/lib/site';

/**
 * Content for the faq page, kept out of the page file so the site
 * assistant reads exactly what the page renders — one source, so the
 * two can never disagree.
 *
 * Dates and matching factors are read from the cohort calendar and the
 * matching engine rather than typed out. Answers with dates are getters, so
 * they read the calendar as the admin last saved it, not as it was at startup. Typed out, they went stale: this
 * page said applications opened "at the end of April", that the cycle ran
 * May to September, and that matching weighed geography — none of which
 * was true of the 2026–27 cohort.
 */

const factors = MATCH_FACTORS.map((f) => `${f.label.charAt(0).toLowerCase()}${f.label.slice(1)} (${f.weight})`);
const factorList = `${factors.slice(0, -1).join(', ')} and ${factors.at(-1)}`;

export const FAQS: { q: string; a: string }[] = [
  {
    q: 'What does GHMe stand for?',
    a: 'Global Health Mentorships — the name we go by throughout the programme.',
  },
  {
    q: 'What is an SYP?',
    a: 'Student and Young Professional — our term for a mentee. We use SYP throughout rather than "mentee" to describe who someone is, not just their role in the pairing.',
  },
  {
    q: 'When can I apply, as an SYP or a mentor?',
    get a() {
      return `For the ${COHORT.label} cohort, mentor applications open on ${longDate(COHORT.mentorCallOpens)} and SYP applications on ${longDate(COHORT.menteeCallOpens)}, through the call for applications — the forms are on the Contact page, one each for mentors and SYPs in the general programme and in Women Mentoring Women. There is no sign-up form on this site: the team selects applicants in ${COHORT.matchingMonth} and emails the people selected a link to set up their account. The mentorship runs from ${longDate(COHORT.starts)} to ${longDate(COHORT.ends)}, with programme meetings at ${COHORT.meetingTime} — every date is on the Get involved page.`;
    },
  },
  {
    q: 'When does the programme start, and how long does it run?',
    get a() {
      return `The ${COHORT.label} cohort runs for five months, from ${longDate(COHORT.starts)} to ${longDate(COHORT.ends)}, after orientation mixers at the end of December. Many pairs stay in touch well beyond that on their own.`;
    },
  },
  {
    q: 'Where is GHMe based?',
    a: 'Registered as a nonprofit in Copenhagen, Denmark, but run entirely online — the volunteer team is spread across the countries the programme itself serves.',
  },
  {
    q: 'Do I qualify as a mentor?',
    a: 'Generally, if you have at least five years of global health work experience, are comfortable working across cultural contexts and disciplines, and can give roughly eight hours a month over the five-month cycle.',
  },
  {
    q: 'How are mentors and SYPs matched?',
    a: `By a scoring engine that shows its reasoning on every match. It weighs ${factorList}, and never gives a mentor more SYPs than they offered to take. Where you live carries no weight: the programme pairs people across borders on purpose.`,
  },
  {
    q: 'How can I join the team?',
    a: 'The team opens applications when a role becomes available. Get in touch and we will let you know when vacancies open.',
  },
  {
    q: 'How is the programme evaluated?',
    a: "Each cycle is evaluated before, during and after, and what's learned feeds directly into the next cycle's design.",
  },
  {
    q: "I applied before and wasn't accepted — can I apply again?",
    a: 'Yes, always. Not being accepted usually just means you didn’t match a group that particular year, not anything about the application itself.',
  },
];
