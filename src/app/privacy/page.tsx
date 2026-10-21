import type { Metadata } from 'next';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { SITE } from '@/lib/site';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'Privacy policy',
  description:
    'What data Global Health Mentorships collects, why, and how to have yours removed.',
  path: '/privacy',
});

/** Static and CDN-cached; hourly so the header's cohort stage can't lag further. */
export const revalidate = 3600;

const UPDATED = '11 September 2026';

export default async function PrivacyPage() {

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />

      <div className="mx-auto max-w-[68ch] px-gutter py-16 md:px-container-margin md:py-20">
        <p className="text-label-sm text-secondary">Legal</p>
        <h1 className="mt-4 font-display text-[32px] font-bold leading-tight text-primary md:text-[40px]">
          Privacy policy
        </h1>
        <p className="mt-3 text-label-sm text-on-surface-variant">Last updated {UPDATED}</p>

        <div className="prose-legal mt-10 flex flex-col gap-8 text-body-md leading-relaxed text-on-surface">
          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">Who this covers</h2>
            <p className="mt-3">
              This policy applies to everyone with a login on the Global Health Mentorships platform —
              mentors, mentees (SYPs), coordinators, institutional leads, and admins — and to visitors
              of the public pages who submit a message through the contact form.
            </p>
          </section>

          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">How your account is created</h2>
            <p className="mt-3">
              There is no public sign-up form. Every account starts from a call for applications: a
              coordinator or admin reviews the responses collected outside the platform (typically a
              Google Form feeding a Google Sheet), imports the roster, and the platform emails each
              person a one-time link to activate their own account and set their own password. If you
              never applied and received such an email, you do not have an account here.
            </p>
          </section>

          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">What we collect</h2>
            <ul className="mt-3 flex list-disc flex-col gap-2 pl-5">
              <li><strong>Profile data</strong> you or your coordinator provides: name, email, role, specialty or area of interest, institution, location, spoken languages, and stated interests.</li>
              <li><strong>Mentorship activity</strong>: goals, milestones, workspace notes, meeting records, and messages exchanged with your matched mentor or mentee.</li>
              <li><strong>Account security data</strong>: a hashed (never plaintext) password, session records, and two-factor verification codes.</li>
              <li><strong>Coaching interactions</strong> with the in-app assistant — your questions and its responses, stored encrypted where the server is configured to do so.</li>
              <li><strong>Contact form submissions</strong> from visitors who are not (yet) account holders.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">What we don&rsquo;t do</h2>
            <p className="mt-3">
              We don&rsquo;t sell or rent your data to anyone. We don&rsquo;t run advertising trackers, and the
              platform currently has no third-party analytics on the pages behind your login. We don&rsquo;t
              use your data to train external AI models — the in-app coach is grounded in your own
              account&rsquo;s data at the moment you ask it something, not a training pipeline.
            </p>
          </section>

          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">The public website</h2>
            <p className="mt-3">
              When you read a page on this site we count it — the page&rsquo;s address and the time, nothing
              else. No cookie is set, and no IP address, device or browser detail is kept, so the count
              can&rsquo;t be traced back to you. If your browser sends Do Not Track or Global Privacy Control,
              you aren&rsquo;t counted at all.
            </p>
            <p className="mt-3">
              When you ask the site assistant something, we record which topic it was about (for example,
              &ldquo;applying&rdquo;), never what you typed. Where the assistant&rsquo;s AI is switched on, your
              question is sent to Anthropic, which processes it only to write the answer. When you use the
              contact form, we keep your
              name, email address and message so the team can reply, and delete them on request.
            </p>
          </section>

          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">Who else sees it</h2>
            <p className="mt-3">
              Your profile is visible to the coordinators running your programme and to the mentor or
              mentee you&rsquo;re matched with, to the extent the console shows it. We use a small number of
              service providers to run the platform, each acting only on our instructions:
            </p>
            <ul className="mt-3 flex list-disc flex-col gap-2 pl-5">
              <li><strong>Supabase</strong> — hosts the database everything above lives in.</li>
              <li><strong>Netlify</strong> — hosts and serves the application itself.</li>
              <li><strong>Gmail / SMTP</strong> — delivers account-activation, verification, and notification email.</li>
              <li><strong>Google reCAPTCHA</strong> — where enabled, screens the public contact form for automated abuse.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">How long we keep it</h2>
            <p className="mt-3">
              We keep your data for as long as your account is active. If you leave the programme, ask
              your coordinator to have your account deactivated, or delete it yourself at any time — see
              below.
            </p>
          </section>

          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">Deleting your account</h2>
            <p className="mt-3">
              Every account holder can permanently delete their own account from{' '}
              <strong>Settings → Danger zone</strong>, with no need to email anyone and wait. Deleting your
              account immediately removes your login and clears your name, email, and location from your
              profile. Records tied to a mentorship you were part of — the pairing itself, shared notes,
              milestones — remain visible to the other person in that mentorship, attributed to
              &ldquo;Deleted user,&rdquo; rather than being erased out from under them.
            </p>
          </section>

          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">Security</h2>
            <p className="mt-3">
              Passwords are hashed with scrypt and never stored or logged in plain text. Every account
              can require a six-digit, single-use code emailed at sign-in. Sessions expire automatically
              after a period of inactivity. We apply a strict content-security policy, HSTS, and standard
              anti-clickjacking headers to every page the platform serves, not just the marketing site.
            </p>
          </section>

          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">Children</h2>
            <p className="mt-3">
              This platform is intended for students, young professionals, and working clinicians, and is
              not directed at children under 16. We don&rsquo;t knowingly collect data from anyone under that
              age.
            </p>
          </section>

          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">Questions or requests</h2>
            <p className="mt-3">
              For anything about your data that isn&rsquo;t covered by the self-service tools above — including
              a request to access, correct, or export it — write to{' '}
              <a href={`mailto:${SITE.contactEmail}`} className="font-semibold text-primary hover:underline">
                {SITE.contactEmail}
              </a>.
            </p>
          </section>
        </div>
      </div>

      <SiteFooter />
    </div>
  );
}
