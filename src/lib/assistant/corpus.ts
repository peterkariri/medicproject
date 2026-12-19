import { FAQS } from '@/content/faq';
import { TIMELINE, VALUES } from '@/content/about';
import { PARTNERS } from '@/content/partnerships';
import { MATCH_FACTORS, MENTOR_POINTS, MENTOR_REQUIREMENTS, MODULES, SYP_POINTS } from '@/content/programs';
import { GROUPS } from '@/content/team';
import { listPosts } from '@/lib/posts';
import { APPLICATION_FORMS, COHORT, SITE, longDate } from '@/lib/site';

/**
 * Everything the site assistant knows, as one document.
 *
 * Built from the same content modules the public pages render, so the
 * assistant can only ever say what the site says — when a page's content
 * changes, the assistant's knowledge changes with it, with no separate copy to
 * keep in step. That is what "trained on the site's data" means here: the
 * model is grounded in the content at answer time, not fine-tuned on it.
 *
 * Deterministic on purpose. This text is the cached prefix of every request,
 * and caching is a byte-for-byte prefix match: a timestamp, a shuffled list or
 * a re-sorted blog post would silently make every request pay full price.
 * Nothing in here may depend on the current time — today's date goes in a
 * separate block after the cache breakpoint (see route.ts).
 */
export async function buildCorpus(): Promise<string> {
  const out: string[] = [];
  const section = (title: string) => out.push(`\n## ${title}\n`);

  section('The organisation');
  out.push(
    `${SITE.name} (${SITE.shortName}) is a volunteer organisation based in ${SITE.location}. ` +
      'It runs an online mentorship programme pairing students and young professionals (SYPs) in global health with ' +
      'experienced global health mentors in other countries.',
  );
  out.push(`Contact email: ${SITE.contactEmail}`);
  out.push(`Social media: ${SITE.socials.map((s) => `${s.label} ${s.handle} (${s.href})`).join('; ')}`);

  section('Values');
  for (const v of VALUES) out.push(`- ${v.title}: ${v.body}`);

  section('History');
  for (const t of TIMELINE) out.push(`- ${t.year} — ${t.title}: ${t.body}`);

  section(`The ${COHORT.label} cohort calendar`);
  out.push(
    [
      `- Mentor applications open: ${longDate(COHORT.mentorCallOpens)} (via the call for applications, a Google Form)`,
      `- SYP (mentee) applications open: ${longDate(COHORT.menteeCallOpens)}`,
      `- Selection and matching: ${COHORT.matchingMonth}`,
      `- Launch of the mentorship: ${longDate(COHORT.starts)}`,
      `- Closure of the mentorship: ${longDate(COHORT.ends)}`,
      ...COHORT.keyDates.map((d) => `- ${d.note || 'Programme date'}: ${longDate(d.date)}`),
      `- Programme meetings: ${COHORT.meetingRule} Time: ${COHORT.meetingTime}. Dates: ${COHORT.meetings.map((m) => longDate(m.date) + (m.note ? ` (${m.note})` : '')).join('; ')}.`,
      `- Application forms (Google Forms, linked on /contact): ${Object.values(APPLICATION_FORMS).flatMap((t) => [t.mentor, t.mentee]).map((f) => `${f.label} ${f.href}`).join('; ')}.`,
      `- There is no signup form on the website. Mentors and SYPs apply through the call for applications; ` +
        `the programme team selects applicants against its criteria and emails the people selected a link to set a password and sign in.`,
    ].join('\n'),
  );

  section('Being a mentor');
  for (const p of MENTOR_POINTS) out.push(`- ${p}`);
  out.push('Requirements:');
  for (const r of MENTOR_REQUIREMENTS) out.push(`- ${r}`);

  section('Being an SYP (mentee)');
  for (const p of SYP_POINTS) out.push(`- ${p}`);

  section('Learning modules');
  for (const m of MODULES) out.push(`- Month ${m.month}: ${m.title}`);

  section('How matching works');
  out.push(
    'Mentors and SYPs are matched by a scoring engine that explains each recommendation. ' +
      'It pairs people across borders on purpose: location carries no weight. It weighs:',
  );
  for (const f of MATCH_FACTORS) out.push(`- ${f.label}: ${f.weight}`);
  out.push("A mentor is never matched beyond the number of mentees they offered to take.");

  section('Questions and answers');
  for (const f of FAQS) out.push(`Q: ${f.q}\nA: ${f.a}\n`);

  section('The team');
  for (const g of GROUPS) {
    if (g.members.length === 0) {
      out.push(`${g.title}: ${g.note ?? 'Being recruited.'}`);
      continue;
    }
    out.push(`${g.title}:`);
    for (const m of g.members) {
      out.push(`- ${m.name}, ${m.role}${m.country ? `, ${m.country}` : ''}${m.bio ? `. ${m.bio.replace(/\s+/g, ' ')}` : ''}`);
    }
  }

  section('Partners');
  for (const p of PARTNERS) out.push(`- ${p.name}${p.since ? ` (${p.since})` : ''}: ${p.body}`);

  // Published posts only, in a fixed order so the prefix stays byte-stable.
  // A failed read costs the posts, never the whole assistant.
  let posts: Awaited<ReturnType<typeof listPosts>> = [];
  try {
    posts = (await listPosts({ status: 'published' })).sort((a, b) => a.slug.localeCompare(b.slug));
  } catch {
    posts = [];
  }
  if (posts.length > 0) {
    section('Blog posts');
    for (const p of posts) {
      out.push(`### ${p.title} (/blog/${p.slug})\n${p.excerpt}\n\n${p.body.trim()}\n`);
    }
  }

  section('Pages on the site');
  out.push(
    [
      '- / — home',
      '- /about — history and values',
      '- /programs — how the programme works, modules and matching',
      '- /team — the volunteer team',
      '- /women-mentoring-women — the Women Mentoring Women campaign',
      '- /partnerships — partner organisations',
      '- /blog — the blog',
      '- /faq — questions and answers',
      '- /contact — contact and how to apply',
      '- /login — member sign-in',
    ].join('\n'),
  );

  return out.join('\n').trim();
}

const TTL_MS = 5 * 60_000;
// On globalThis so the admin settings route and the assistant route, which
// Next.js may bundle apart, share one cache — and one reset.
const cache = ((globalThis as unknown as { __ghmpCorpus?: { memo: { at: number; text: Promise<string> } | null } })
  .__ghmpCorpus ??= { memo: null });

/** Drops the cached corpus, so an admin's edit to the calendar reaches the assistant at once. */
export function resetCorpus() {
  cache.memo = null;
}

/**
 * The corpus, rebuilt at most every five minutes per server instance. The
 * static content only changes on deploy; the blog is the part that moves, and
 * a new post reaching the assistant five minutes late costs nothing. Holding
 * the promise rather than the string means concurrent first requests share one
 * build instead of each reading the blog.
 */
export function getCorpus(now = Date.now()): Promise<string> {
  // buildCorpus never rejects — its one fallible read, the blog, is caught
  // inside — so a memoised promise can't pin a failure for five minutes.
  if (!cache.memo || now - cache.memo.at > TTL_MS) cache.memo = { at: now, text: buildCorpus() };
  return cache.memo.text;
}
