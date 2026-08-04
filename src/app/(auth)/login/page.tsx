import type { Metadata } from 'next';
import { LoginForm } from '@/components/auth/LoginForm';
import { DemoAccounts } from '@/components/auth/DemoAccounts';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; email?: string }>;
}) {
  const { next, email } = await searchParams;

  return (
    <div className="flex flex-col gap-8">
      <LoginForm next={next} demoEmail={email} />
      <DemoAccounts />
    </div>
  );
}
