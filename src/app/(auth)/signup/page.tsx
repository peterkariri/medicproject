import type { Metadata } from 'next';
import { SignupForm } from '@/components/auth/SignupForm';
import { getInstitutions } from '@/lib/db';

export const metadata: Metadata = { title: 'Create your account' };

export default async function SignupPage() {
  return <SignupForm institutions={getInstitutions()} />;
}
