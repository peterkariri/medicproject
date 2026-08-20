import type { Metadata } from 'next';
import { Icon } from '@/components/ui/Icon';
import { LoginForm } from '@/components/auth/LoginForm';
import { DemoAccounts } from '@/components/auth/DemoAccounts';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; email?: string; timeout?: string }>;
}) {
  const { next, email, timeout } = await searchParams;

  return (
    <div className="flex flex-col gap-8">
      {timeout && (
        <p className="flex items-start gap-2 rounded-2xl border border-outline-variant/30 bg-surface-container p-4 text-label-md text-on-surface-variant">
          <Icon name="info" size={16} className="mt-0.5 shrink-0" />
          You were signed out after 20 minutes of inactivity. Sign in again to continue.
        </p>
      )}
      <LoginForm next={next} demoEmail={email} />
      <DemoAccounts />
    </div>
  );
}
