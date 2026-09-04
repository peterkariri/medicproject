import type { Metadata } from 'next';
import Link from 'next/link';
import { ClaimAccountForm } from '@/components/auth/ClaimAccountForm';
import { Icon } from '@/components/ui/Icon';
import { resolvePerson } from '@/lib/auth/session';
import { getInviteByCode, inviteStatus } from '@/lib/invites';
import { ROLE_LABELS } from '@/lib/roles';

export const metadata: Metadata = { title: 'Activate your account' };
export const dynamic = 'force-dynamic';

function ProblemState({ message, linkToLogin }: { message: string; linkToLogin?: boolean }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-3 rounded-2xl border border-error/30 bg-error-container/40 p-5 text-on-error-container">
        <Icon name="warning" size={20} className="mt-0.5 shrink-0" />
        <div>
          <h1 className="text-label-lg font-bold">This invite can&rsquo;t be used</h1>
          <p className="mt-1 text-label-md">{message}</p>
        </div>
      </div>
      {linkToLogin && (
        <Link href="/login" className="text-center text-label-md font-semibold text-primary hover:underline">
          Go to sign in
        </Link>
      )}
    </div>
  );
}

export default async function ClaimAccountPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const { code } = await searchParams;

  if (!code) {
    return <ProblemState message="This link is missing its invite code." />;
  }

  const invite = await getInviteByCode(code);
  if (!invite) {
    return <ProblemState message="That invite link is not valid." />;
  }

  const status = inviteStatus(invite);
  if (status === 'accepted') {
    return <ProblemState message="This invite has already been used." linkToLogin />;
  }
  if (status === 'revoked') {
    return <ProblemState message="This invite has been revoked. Contact your programme admin." />;
  }
  if (status === 'expired') {
    return <ProblemState message="This invite has expired. Ask your programme admin to resend it." />;
  }

  const person = await resolvePerson(invite.personId);
  if (!person) {
    return <ProblemState message="Your profile could not be found. Contact your programme admin." />;
  }

  return (
    <ClaimAccountForm code={code} name={person.name} email={invite.email} roleLabel={ROLE_LABELS[invite.role]} />
  );
}
