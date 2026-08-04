import type { Metadata } from 'next';
import { Card, CardHeader } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Callout } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { getSupportArticles, getTickets } from '@/lib/db';
import { getSession } from '@/lib/session';
import { TicketForm } from '@/components/support/TicketForm';

export const metadata: Metadata = { title: 'Support' };

export default async function SupportPage() {
  const { user } = await getSession();
  const articles = getSupportArticles();
  const tickets = getTickets(user.id);
  const categories = Array.from(new Set(articles.map((a) => a.category)));

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Support"
        description="How the platform's scoring, matching and privacy rules actually work."
      />

      <Callout
        eyebrow="AI Coach"
        title="Ask the coach anything about your programme"
        icon="psychology"
      >
        The coach in the sidebar answers questions about mentorship health, matching decisions and
        your next best action, using live programme data rather than canned copy.
      </Callout>

      <div className="flex flex-wrap gap-2">
        {categories.map((category) => (
          <Chip key={category} tone="neutral">
            {category}
          </Chip>
        ))}
      </div>

      <Card>
        <CardHeader title="Frequently asked" icon="help_outline" />
        <ul className="flex flex-col divide-y divide-outline-variant/20">
          {articles.map((article) => (
            <li key={article.id} className="py-5 first:pt-0 last:pb-0">
              <details className="group">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4">
                  <div className="min-w-0">
                    <span className="text-label-sm uppercase tracking-wider text-on-surface-variant">
                      {article.category}
                    </span>
                    <p className="mt-1 text-body-lg font-semibold text-primary">
                      {article.question}
                    </p>
                  </div>
                  <Icon
                    name="expand_more"
                    className="mt-1 shrink-0 text-outline transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="mt-3 max-w-3xl text-body-md text-on-surface-variant">
                  {article.answer}
                </p>
              </details>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <CardHeader
          title="Contact the programme office"
          icon="send"
          subtitle="Requests are routed to your coordinator"
        />
        <TicketForm initialTickets={tickets} />
      </Card>

      <Card tone="glass">
        <CardHeader size="sm" icon="lock" title="Data & privacy" />
        <p className="max-w-3xl text-body-md text-on-surface-variant">
          Roadmaps, shared notes and session syntheses are visible to the mentee and their assigned
          mentor. Coordinators see aggregate health scores and the intervention queue; institutions
          see anonymised cohort outcomes only. Role switching is scoped to your session.
        </p>
      </Card>
    </div>
  );
}
