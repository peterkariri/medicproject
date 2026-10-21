import type { Metadata } from 'next';
import { DeleteAccountCard } from '@/components/settings/DeleteAccountCard';
import { SecurityPanel } from '@/components/settings/SecurityPanel';
import { Avatar } from '@/components/ui/Avatar';
import { LinkButton } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { readAuth } from '@/lib/auth/session';
import { getSessionsForUser } from '@/lib/auth/store';
import { getInstitution } from '@/lib/db';
import { requireAuth } from '@/lib/auth/session';
import { ROLE_LABELS } from '@/lib/roles';
import { ProfileForm } from '@/components/settings/ProfileForm';

export const metadata: Metadata = { title: 'Account settings' };

export default async function SettingsPage() {
  await requireAuth();
  const auth = (await readAuth())!;
  const { account, user, session } = auth;

  const sessions = (await getSessionsForUser(account.id)).map((s) => ({
    id: s.id,
    createdAt: s.createdAt,
    expiresAt: s.expiresAt,
    userAgent: s.userAgent,
    current: s.id === session.id,
  }));

  const institution = getInstitution(user.institutionId);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Account settings"
        description="Your profile, security and signed-in devices."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader size="sm" icon="person" title="Profile" />
            <div className="flex items-center gap-4">
              <Avatar name={user.name} id={user.id} size="xl" ring />
              <div className="min-w-0">
                <p className="truncate text-body-lg font-semibold text-primary">{user.name}</p>
                <p className="truncate text-label-md text-on-surface-variant">{account.email}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Chip tone="primary">{ROLE_LABELS[account.role]}</Chip>
                  <Chip>{user.specialty}</Chip>
                  {user.stage !== '—' && <Chip>{user.stage}</Chip>}
                </div>
              </div>
            </div>

            <dl className="mt-6 flex flex-col gap-3 border-t border-outline-variant/20 pt-4 text-label-md">
              <div className="flex justify-between gap-4">
                <dt className="text-on-surface-variant">Institution</dt>
                <dd className="text-right font-semibold text-primary">
                  {institution?.name ?? '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-on-surface-variant">Location</dt>
                <dd className="text-right font-semibold text-primary">{user.location}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-on-surface-variant">Email verified</dt>
                <dd className="text-right font-semibold text-primary">
                  {account.emailVerified ? 'Yes' : 'Pending'}
                </dd>
              </div>
            </dl>

            <LinkButton
              href={`/people/${user.id}`}
              variant="outline"
              fullWidth
              size="sm"
              className="mt-5"
            >
              View public profile
            </LinkButton>
          </Card>

          <Card>
            <CardHeader size="sm" icon="edit" title="Edit your profile" />
            {auth.impersonating ? (
              <p className="text-label-md text-on-surface-variant">
                You&apos;re previewing another console. Leave the preview to edit your own profile.
              </p>
            ) : (
              <ProfileForm
                isMentor={account.role === 'mentor'}
                initial={{
                  title: user.title,
                  specialty: user.specialty,
                  stage: user.stage,
                  location: user.location,
                  timezoneOffset: user.timezoneOffset ?? null,
                  languages: user.languages,
                  interests: user.interests,
                  capacity: user.capacity,
                }}
              />
            )}
          </Card>

          <Card tone="glass">
            <CardHeader size="sm" icon="download" title="Your data" />
            <p className="mb-4 text-label-md text-on-surface-variant">
              Export your milestones, competencies, protocols and publications as a CSV.
            </p>
            {/* A file download, so a plain anchor: <Link> would prefetch and
                client-route an API response. (The lint rule only fires because
                api/[...path] makes every /api URL look like a route.) */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/api/export?type=cv"
              className="inline-flex items-center gap-2 rounded-lg border border-outline-variant/40 px-4 py-2 text-label-md text-primary transition-colors hover:bg-surface-container-high"
            >
              <Icon name="download" size={18} />
              Download CV export
            </a>
          </Card>

          <DeleteAccountCard />
        </div>

        <SecurityPanel
          twoFactorEnabled={account.twoFactorEnabled}
          sessions={sessions}
          lastLoginAt={account.lastLoginAt}
        />
      </div>
    </div>
  );
}
