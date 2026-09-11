import type { Metadata } from 'next';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { readAuth } from '@/lib/auth/session';
import { ROLE_HOME } from '@/lib/roles';

export const metadata: Metadata = {
  title: 'Terms of service — Global Health Mentorships',
  description: 'The terms covering use of the Global Health Mentorships platform.',
};

export const dynamic = 'force-dynamic';

const UPDATED = '11 September 2026';

export default async function TermsPage() {
  const auth = await readAuth();

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader signedIn={Boolean(auth)} home={auth ? ROLE_HOME[auth.role] : '/login'} />

      <div className="mx-auto max-w-[68ch] px-gutter py-16 md:px-container-margin md:py-20">
        <p className="text-label-sm uppercase tracking-[0.2em] text-secondary">Legal</p>
        <h1 className="mt-4 font-display text-[32px] font-bold leading-tight text-primary md:text-[40px]">
          Terms of service
        </h1>
        <p className="mt-3 text-label-sm text-on-surface-variant">Last updated {UPDATED}</p>

        <div className="mt-10 flex flex-col gap-8 text-body-md leading-relaxed text-on-surface">
          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">1. What this is</h2>
            <p className="mt-3">
              Global Health Mentorships (&ldquo;GHMP,&rdquo; &ldquo;we,&rdquo; &ldquo;the platform&rdquo;) is a
              volunteer-run mentorship programme connecting students and young professionals (SYPs) in
              global health with senior mentors, over a structured multi-month cycle. These terms cover
              anyone with a login: mentors, mentees, coordinators, institutional leads, and admins.
            </p>
          </section>

          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">2. How an account works</h2>
            <p className="mt-3">
              Accounts are not self-registered. You&rsquo;re added by a programme coordinator or admin after
              applying through a call for applications, and you receive a one-time email link to activate
              your own account and set your own password. You&rsquo;re responsible for keeping your password
              and any device you&rsquo;re signed in on secure, and for enabling the platform&rsquo;s email-based
              two-factor verification, which is on by default.
            </p>
          </section>

          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">3. Acceptable use</h2>
            <p className="mt-3">You agree not to:</p>
            <ul className="mt-3 flex list-disc flex-col gap-2 pl-5">
              <li>Share your login, or use another person&rsquo;s account or activation link.</li>
              <li>Use the platform to harass, discriminate against, or misrepresent yourself to a mentor, mentee, or staff member.</li>
              <li>Attempt to access data, consoles, or accounts belonging to a programme or person you&rsquo;re not part of.</li>
              <li>Upload a roster of people who have not actually applied to or consented to join the programme.</li>
              <li>Use automated tools to scrape, probe, or overload the platform.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">4. Matching</h2>
            <p className="mt-3">
              Mentor–mentee pairings are produced by a weighted, rules-based matching engine — not a
              guarantee of fit, and not a promise of any particular outcome from the relationship.
              Coordinators can review, reassign, or intervene in a pairing at their discretion. What the
              engine actually weighs is described on the{' '}
              <a href="/programs" className="font-semibold text-primary hover:underline">Get involved</a>{' '}
              page and stays accurate to the code that runs it.
            </p>
          </section>

          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">5. Content you submit</h2>
            <p className="mt-3">
              Notes, messages, milestones, and other content you add stay associated with your account and
              are visible to the coordinators and the counterpart in your mentorship, as the console
              describes. You&rsquo;re responsible for the accuracy of what you submit and for not posting
              anything you don&rsquo;t have the right to share.
            </p>
          </section>

          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">6. Deactivation and deletion</h2>
            <p className="mt-3">
              You can delete your own account at any time from Settings — see the{' '}
              <a href="/privacy" className="font-semibold text-primary hover:underline">privacy policy</a>{' '}
              for exactly what that does. We may suspend or remove an account that violates section 3, or
              at a coordinator&rsquo;s request when someone leaves the programme they were part of.
            </p>
          </section>

          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">7. No warranty</h2>
            <p className="mt-3">
              The platform is provided as-is, run by a volunteer team, without a warranty of
              uninterrupted or error-free operation. We aim to keep it reliable and will fix problems we
              become aware of, but we don&rsquo;t guarantee a specific level of uptime or support response
              time.
            </p>
          </section>

          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">8. Changes</h2>
            <p className="mt-3">
              We may update these terms as the platform changes. Continuing to use your account after an
              update means you accept the current version, which will always be posted here with the date
              above kept current.
            </p>
          </section>

          <section>
            <h2 className="font-display text-[20px] font-bold text-primary">9. Contact</h2>
            <p className="mt-3">
              Questions about these terms go to{' '}
              <a href="mailto:hello@ghmp.health" className="font-semibold text-primary hover:underline">
                hello@ghmp.health
              </a>.
            </p>
          </section>
        </div>
      </div>

      <SiteFooter />
    </div>
  );
}
